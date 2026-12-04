plugins {
    java
    id("com.gradleup.shadow") version "9.2.2"
}

group = "dev.codingschool"
version = "0.1.0"

repositories {
    mavenCentral()
    maven("https://repo.papermc.io/repository/maven-public/")
}

dependencies {
    // Provided by the server at runtime, so not packed into the jar
    compileOnly("io.papermc.paper:paper-api:1.21.4-R0.1-SNAPSHOT")
    implementation("org.java-websocket:Java-WebSocket:1.6.0")

    // MockBukkit 4.45.x is the last line built on paper-api 1.21.4, the server's version
    testImplementation("io.papermc.paper:paper-api:1.21.4-R0.1-SNAPSHOT")
    testImplementation("org.mockbukkit.mockbukkit:mockbukkit-v1.21:4.45.1")
    testImplementation(platform("org.junit:junit-bom:5.13.4"))
    testImplementation("org.junit.jupiter:junit-jupiter")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

java {
    // Paper 1.21.4 runs on Java 21; release keeps the bytecode at 21 on any newer JDK
    tasks.withType<JavaCompile>().configureEach {
        options.release.set(21)
        options.encoding = "UTF-8"
    }
}

tasks {
    processResources {
        val props = mapOf("version" to project.version)
        inputs.properties(props)
        filesMatching("plugin.yml") { expand(props) }
    }

    shadowJar {
        archiveClassifier.set("")
        // Own copy of the library, so it cannot clash with another plugin's
        relocate("org.java_websocket", "dev.codingschool.mcide.libs.websocket")
        // Paper already ships SLF4J
        dependencies { exclude(dependency("org.slf4j:.*")) }
    }

    // Only the shaded jar: the server would load a second copy of the plugin otherwise
    jar { enabled = false }

    build { dependsOn(shadowJar) }

    test {
        useJUnitPlatform()
        testLogging { events("failed"); exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL }
    }
}
