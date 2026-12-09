package dev.codingschool.core.plots;

import java.util.List;

/** Where the plot registry keeps its records between restarts. Main thread only. */
public interface PlotStore {

    /** Keeps nothing: the registry lives only in memory. */
    PlotStore NONE = new PlotStore() {
        @Override
        public List<PlotRecord> load() {
            return List.of();
        }

        @Override
        public void save(List<PlotRecord> records) {
        }
    };

    /** The records saved last time; empty on the first start. */
    List<PlotRecord> load();

    /** Replaces the saved records with these. */
    void save(List<PlotRecord> records);
}
