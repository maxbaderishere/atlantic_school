rootProject.name = "codingschool-plugins"

// Four parts, Core first: it carries the shared api, McIde and Classroom depend on it
include("api", "core", "mcide", "classroom")
