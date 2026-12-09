package dev.codingschool.core.plots;

import dev.codingschool.api.plots.PlotCell;
import java.io.File;
import java.io.IOException;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.logging.Level;
import java.util.logging.Logger;
import org.bukkit.configuration.InvalidConfigurationException;
import org.bukkit.configuration.file.YamlConfiguration;

/**
 * The plot registry in a YAML file of Core's data folder ({@code plugins/Core/plots.yml}).
 *
 * <pre>
 * plots:
 *   - owner: 0b6f...      # the public id of the API user
 *     player: 1c3e...     # the owner's player UUID
 *     world: plots
 *     gx: 1
 *     gz: 0
 *     closed: false
 *     members: [5d2a...]  # the plot's union
 * </pre>
 *
 * A broken record is skipped with a warning; the file is written through a temporary file, so a crash
 * in the middle of a save leaves the previous version.
 */
public final class YamlPlotStore implements PlotStore {
    private final File file;
    private final Logger logger;

    /**
     * @param file   the YAML file; created on the first save
     * @param logger where broken records and failed saves are reported
     */
    public YamlPlotStore(File file, Logger logger) {
        this.file = file;
        this.logger = logger;
    }

    @Override
    public List<PlotRecord> load() {
        if (!file.isFile()) {
            return List.of();
        }
        YamlConfiguration yaml = new YamlConfiguration();
        try {
            yaml.load(file);
        } catch (IOException | InvalidConfigurationException e) {
            logger.log(Level.SEVERE, "Cannot read " + file + ": the plot registry starts empty", e);
            return List.of();
        }
        List<PlotRecord> records = new ArrayList<>();
        for (Map<?, ?> map : yaml.getMapList("plots")) {
            try {
                records.add(read(map));
            } catch (RuntimeException e) {
                logger.warning("Skipping a broken plot record in " + file + ": " + map);
            }
        }
        return records;
    }

    private static PlotRecord read(Map<?, ?> map) {
        Set<UUID> members = new HashSet<>();
        if (map.get("members") instanceof List<?> list) {
            for (Object member : list) {
                members.add(UUID.fromString(String.valueOf(member)));
            }
        }
        PlotCell cell = new PlotCell(String.valueOf(map.get("world")),
                ((Number) map.get("gx")).intValue(), ((Number) map.get("gz")).intValue());
        return new PlotRecord(String.valueOf(map.get("owner")), UUID.fromString(String.valueOf(map.get("player"))),
                cell, Boolean.TRUE.equals(map.get("closed")), members);
    }

    @Override
    public void save(List<PlotRecord> records) {
        List<Map<String, Object>> maps = new ArrayList<>();
        for (PlotRecord record : records) {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("owner", record.owner());
            map.put("player", record.player().toString());
            map.put("world", record.cell().world());
            map.put("gx", record.cell().gx());
            map.put("gz", record.cell().gz());
            map.put("closed", record.closed());
            map.put("members", record.members().stream().map(UUID::toString).sorted().toList());
            maps.add(map);
        }
        YamlConfiguration yaml = new YamlConfiguration();
        yaml.set("plots", maps);
        try {
            File parent = file.getAbsoluteFile().getParentFile();
            Files.createDirectories(parent.toPath());
            File temp = new File(parent, file.getName() + ".tmp");
            yaml.save(temp);
            try {
                Files.move(temp.toPath(), file.toPath(), StandardCopyOption.REPLACE_EXISTING,
                        StandardCopyOption.ATOMIC_MOVE);
            } catch (AtomicMoveNotSupportedException e) {
                Files.move(temp.toPath(), file.toPath(), StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException e) {
            logger.log(Level.SEVERE, "Cannot save the plot registry to " + file, e);
        }
    }
}
