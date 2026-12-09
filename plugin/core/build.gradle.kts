// Core: the base of the school's world (plots). Packs the shared api into its jar.
plugins {
    id("com.gradleup.shadow")
}

dependencies {
    "implementation"(project(":api"))
    // FastAsyncWorldEdit is on the server (docker-compose.yml): plot reset pastes through it.
    // Only its own jars, at the server's version; the libraries they use are not needed to compile.
    "compileOnly"("com.fastasyncworldedit:FastAsyncWorldEdit-Core:2.16.3") { isTransitive = false }
    "compileOnly"("com.fastasyncworldedit:FastAsyncWorldEdit-Bukkit:2.16.3") { isTransitive = false }
}

tasks {
    named<com.github.jengelman.gradle.plugins.shadow.tasks.ShadowJar>("shadowJar") {
        archiveBaseName.set("core")
        archiveClassifier.set("")
        @Suppress("UNCHECKED_CAST")
        destinationDirectory.set(rootProject.extra["pluginJars"] as Provider<Directory>)
        // The api is not relocated: other plugins see its classes through Core
    }

    // Only the shaded jar: the server would load a second copy of the plugin otherwise
    named<Jar>("jar") { enabled = false }

    named("build") { dependsOn("shadowJar") }
}
