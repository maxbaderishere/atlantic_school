// The school's Paper plugins: api (shared interfaces), mcide (students' code in the world),
// classroom (/build, later lessons). `./gradlew build` builds and tests all of them and puts the
// plugin jars into build/libs, which docker-compose.yml mounts into the server.
plugins {
    base
    id("com.gradleup.shadow") version "9.2.2" apply false
}

allprojects {
    group = "dev.codingschool"
    version = "0.1.0"
}

/** Where the server picks the plugin jars up from. */
val pluginJars = layout.buildDirectory.dir("libs")
extra["pluginJars"] = pluginJars

subprojects {
    apply(plugin = "java")

    repositories {
        mavenCentral()
        maven("https://repo.papermc.io/repository/maven-public/")
    }

    dependencies {
        // Provided by the server at runtime, so never packed into a jar
        "compileOnly"("io.papermc.paper:paper-api:1.21.4-R0.1-SNAPSHOT")

        // MockBukkit 4.45.x is the last line built on paper-api 1.21.4, the server's version
        "testImplementation"("io.papermc.paper:paper-api:1.21.4-R0.1-SNAPSHOT")
        "testImplementation"("org.mockbukkit.mockbukkit:mockbukkit-v1.21:4.45.1")
        "testImplementation"(platform("org.junit:junit-bom:5.13.4"))
        "testImplementation"("org.junit.jupiter:junit-jupiter")
        "testRuntimeOnly"("org.junit.platform:junit-platform-launcher")
    }

    // Paper 1.21.4 runs on Java 21; release keeps the bytecode at 21 on any newer JDK
    tasks.withType<JavaCompile>().configureEach {
        options.release.set(21)
        options.encoding = "UTF-8"
    }

    tasks.withType<ProcessResources>().configureEach {
        val props = mapOf("version" to project.version)
        inputs.properties(props)
        filesMatching("plugin.yml") { expand(props) }
    }

    tasks.withType<Test>().configureEach {
        useJUnitPlatform()
        testLogging {
            events("failed")
            exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL
        }
    }
}
