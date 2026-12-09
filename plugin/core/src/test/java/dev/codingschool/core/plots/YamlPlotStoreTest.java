package dev.codingschool.core.plots;

import static org.junit.jupiter.api.Assertions.assertEquals;

import dev.codingschool.api.plots.PlotCell;
import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.logging.Logger;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class YamlPlotStoreTest {

    @TempDir
    Path dir;

    private final Logger logger = Logger.getLogger("YamlPlotStoreTest");

    @Test
    void noFileMeansNoRecords() {
        assertEquals(List.of(), new YamlPlotStore(dir.resolve("plots.yml").toFile(), logger).load());
    }

    @Test
    void recordsComeBackAsTheyWereSaved() {
        File file = dir.resolve("sub/plots.yml").toFile();
        List<PlotRecord> records = List.of(
                new PlotRecord("u1", new UUID(0, 1), new PlotCell("plots", 1, 0), true, Set.of(new UUID(0, 2))),
                new PlotRecord("u2", new UUID(0, 3), new PlotCell("plots", -1, 2), false, Set.of()));

        new YamlPlotStore(file, logger).save(records);

        assertEquals(records, new YamlPlotStore(file, logger).load());
    }

    @Test
    void aBrokenRecordIsSkipped() throws IOException {
        Path file = dir.resolve("plots.yml");
        Files.writeString(file, """
                plots:
                  - owner: u1
                    player: not-a-uuid
                    world: plots
                    gx: 1
                    gz: 0
                  - owner: u2
                    player: 00000000-0000-0000-0000-000000000003
                    world: plots
                    gx: 2
                    gz: 0
                """);

        assertEquals(List.of(new PlotRecord("u2", new UUID(0, 3), new PlotCell("plots", 2, 0), false, Set.of())),
                new YamlPlotStore(file.toFile(), logger).load());
    }
}
