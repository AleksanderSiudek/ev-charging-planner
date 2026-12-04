# ---- Stage 1: build ----
# Maven with Java 21 builds the JAR
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app

# Copy only pom.xml first and download the dependencies - Docker caches this layer,
# so a code change (without a pom.xml change) does not re-download the libraries.
COPY pom.xml .
RUN mvn dependency:go-offline -q

COPY src ./src
RUN mvn package -DskipTests -q

# ---- Stage 2: production image ----
# Minimal JRE (Alpine = small image, ~200MB instead of ~600MB)
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
