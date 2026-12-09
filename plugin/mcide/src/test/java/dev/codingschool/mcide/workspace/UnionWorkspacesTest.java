package dev.codingschool.mcide.workspace;

import static org.junit.jupiter.api.Assertions.assertEquals;

import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.testing.FakePlots;
import org.bukkit.Location;
import org.bukkit.World;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;
import org.mockbukkit.mockbukkit.ServerMock;
import org.mockbukkit.mockbukkit.entity.PlayerMock;

/** A player standing on the plot of a union they are in works there, with code and in the inspector. */
class UnionWorkspacesTest {
    private final PlotCell own = new PlotCell("plots", 1, 0);
    private final PlotCell host = new PlotCell("plots", -1, 0);
    private final Area ownArea = new Area("plots", 141, 6, 128, 128, 205, 65, 70);
    private final Area hostArea = new Area("plots", -129, 6, 128, 128, -65, 65, 70);

    private ServerMock server;
    private World world;
    private PlayerMock steve;
    private FakePlots plots;
    private Workspaces workspaces;
    private PlayerWorkspaces playerWorkspaces;

    @BeforeEach
    void setUp() {
        server = MockBukkit.mock();
        world = server.addSimpleWorld("plots");
        steve = server.addPlayer("Steve");
        PlayerMock alex = server.addPlayer("Alex");
        plots = new FakePlots();
        plots.assign("u-steve", steve.getUniqueId(), own);
        plots.assign("u-alex", alex.getUniqueId(), host);
        workspaces = Workspaces.of(plots, server::getPlayerExact);
        playerWorkspaces = PlayerWorkspaces.of(plots, server::getPlayer);
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    @Test
    void onAUnionPlotTheCodeAndTheInspectorUseIt() throws ActionException {
        plots.addMember(host, steve.getUniqueId());
        steve.setLocation(new Location(world, -60, 65, 40));

        assertEquals(hostArea, workspaces.forRequest(own, "Steve"));
        assertEquals(hostArea, playerWorkspaces.forPlayer(steve.getUniqueId()));
    }

    @Test
    void onSomeoneElsesPlotItIsOnesOwn() throws ActionException {
        steve.setLocation(new Location(world, -60, 65, 40));

        assertEquals(ownArea, workspaces.forRequest(own, "Steve"));
        assertEquals(ownArea, playerWorkspaces.forPlayer(steve.getUniqueId()));
    }

    @Test
    void onARoadOfflineOrWithoutAPlotNothingChanges() throws ActionException {
        plots.addMember(host, steve.getUniqueId());
        steve.setLocation(new Location(world, 137, 65, 40));

        assertEquals(ownArea, workspaces.forRequest(own, "Steve"));
        assertEquals(ownArea, workspaces.forRequest(own, "Nobody"));
        assertEquals(WholeWorld.INSTANCE, workspaces.forRequest(null, "Steve"));
    }
}
