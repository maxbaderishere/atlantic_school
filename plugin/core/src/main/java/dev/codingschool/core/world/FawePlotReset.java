package dev.codingschool.core.world;

import com.sk89q.worldedit.EditSession;
import com.sk89q.worldedit.WorldEdit;
import com.sk89q.worldedit.WorldEditException;
import com.sk89q.worldedit.bukkit.BukkitAdapter;
import com.sk89q.worldedit.extent.clipboard.BlockArrayClipboard;
import com.sk89q.worldedit.extent.clipboard.Clipboard;
import com.sk89q.worldedit.extent.clipboard.io.BuiltInClipboardFormat;
import com.sk89q.worldedit.extent.clipboard.io.ClipboardFormat;
import com.sk89q.worldedit.extent.clipboard.io.ClipboardFormats;
import com.sk89q.worldedit.extent.clipboard.io.ClipboardWriter;
import com.sk89q.worldedit.function.operation.Operations;
import com.sk89q.worldedit.math.BlockVector3;
import com.sk89q.worldedit.regions.CuboidRegion;
import com.sk89q.worldedit.regions.Region;
import com.sk89q.worldedit.session.ClipboardHolder;
import com.sk89q.worldedit.world.block.BlockState;
import com.sk89q.worldedit.world.block.BlockTypes;
import dev.codingschool.api.plots.PlotBounds;
import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.api.plots.PlotReset;
import dev.codingschool.core.plots.PlotGrid;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.EnumMap;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executor;
import java.util.logging.Logger;
import org.bukkit.Bukkit;
import org.bukkit.Material;
import org.bukkit.World;

/**
 * Plot reset through FastAsyncWorldEdit: pastes {@code schematics/default.schem} of Core's data folder
 * over the whole plot, from {@link DefaultPlot#MIN_Y} up. Before that, everything of the plot from
 * {@link PlotGrid#FLOOR_Y} (the student's y 0) to the top of the world becomes air: a schematic's empty
 * cells are not always pasted as air, so builds would stay. The file is written from
 * {@link DefaultPlot} the first time it is needed; an admin may replace it with another 128x128
 * schematic of the same height. The paste runs on the executor, off the main thread.
 *
 * <p>The only class of Core that touches FAWE: without it on the server the class is never loaded.
 */
public final class FawePlotReset implements PlotReset {
    private final File schematic;
    private final Executor executor;
    private final Logger log;
    private final Object writing = new Object();

    /**
     * @param schematic where the default plot's schematic is, or is written
     * @param executor  runs the pastes, one at a time or several in parallel
     */
    public FawePlotReset(File schematic, Executor executor, Logger log) {
        this.schematic = schematic;
        this.executor = executor;
        this.log = log;
    }

    @Override
    public CompletableFuture<Void> reset(PlotCell cell) {
        if (!PlotGrid.WORLD.equals(cell.world()) || PlotGrid.isSpawn(cell)) {
            throw new IllegalArgumentException("Not a plot: " + cell);
        }
        World world = Bukkit.getWorld(cell.world());
        if (world == null) {
            throw new IllegalArgumentException("No world named '" + cell.world() + "'");
        }
        PlotBounds bounds = PlotGrid.bounds(cell);
        return CompletableFuture.runAsync(() -> paste(world, bounds), executor);
    }

    private void paste(World world, PlotBounds bounds) {
        try (Clipboard clipboard = load()) {
            BlockVector3 size = clipboard.getDimensions();
            if (size.x() != bounds.size() || size.z() != bounds.size()) {
                throw new IllegalStateException(schematic + " is " + size.x() + "x" + size.z()
                        + ", a plot is " + bounds.size() + "x" + bounds.size());
            }
            // The clipboard's lowest corner goes to the plot's lowest corner, whatever origin the file has
            BlockVector3 corner = BlockVector3.at(bounds.originX(), DefaultPlot.MIN_Y, bounds.originZ());
            BlockVector3 to = corner.add(clipboard.getOrigin().subtract(clipboard.getMinimumPoint()));
            Region sky = new CuboidRegion(
                    BlockVector3.at(bounds.originX(), bounds.floorY(), bounds.originZ()),
                    BlockVector3.at(bounds.originX() + bounds.size() - 1, world.getMaxHeight() - 1,
                            bounds.originZ() + bounds.size() - 1));
            try (EditSession session = WorldEdit.getInstance().newEditSessionBuilder()
                    .world(BukkitAdapter.adapt(world))
                    .fastMode(true)
                    .changeSetNull()
                    .limitUnlimited()
                    .build()) {
                // Air first, so whatever a replaced schematic holds above the ground is still pasted
                session.setBlocks(sky, BlockTypes.AIR.getDefaultState());
                Operations.complete(new ClipboardHolder(clipboard).createPaste(session)
                        .to(to).ignoreAirBlocks(false).copyEntities(false).copyBiomes(false).build());
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        } catch (WorldEditException e) {
            throw new IllegalStateException("Could not paste " + schematic, e);
        }
    }

    private Clipboard load() throws IOException {
        synchronized (writing) {
            if (!schematic.isFile()) {
                write();
            }
        }
        ClipboardFormat format = ClipboardFormats.findByFile(schematic);
        if (format == null) {
            throw new IOException("Unknown schematic format: " + schematic);
        }
        return format.load(schematic);
    }

    /** Writes the default plot of {@link DefaultPlot} as a Sponge schematic. */
    private void write() throws IOException {
        File folder = schematic.getParentFile();
        if (folder != null && !folder.isDirectory() && !folder.mkdirs()) {
            throw new IOException("Cannot create " + folder);
        }
        CuboidRegion region = new CuboidRegion(BlockVector3.at(0, DefaultPlot.MIN_Y, 0),
                BlockVector3.at(PlotGrid.PLOT - 1, DefaultPlot.MAX_Y, PlotGrid.PLOT - 1));
        Map<Material, BlockState> states = new EnumMap<>(Material.class);
        try (BlockArrayClipboard clipboard = new BlockArrayClipboard(region)) {
            clipboard.setOrigin(region.getMinimumPoint());
            DefaultPlot.write((x, y, z, block) -> clipboard.setBlock(BlockVector3.at(x, y, z),
                    states.computeIfAbsent(block, m -> BukkitAdapter.adapt(m.createBlockData()))));
            File partial = new File(schematic.getPath() + ".part");
            try (ClipboardWriter writer = BuiltInClipboardFormat.SPONGE_V3_SCHEMATIC
                    .getWriter(new FileOutputStream(partial))) {
                writer.write(clipboard);
            }
            if (!partial.renameTo(schematic)) {
                throw new IOException("Cannot move " + partial + " to " + schematic);
            }
        }
        log.info("Wrote the default plot to " + schematic);
    }
}
