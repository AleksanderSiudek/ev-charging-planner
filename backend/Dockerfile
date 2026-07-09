# ---- Etap 1: budowanie ----
# Pobiera Maven z Java 21, buduje JAR
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app

# Najpierw kopiujemy tylko pom.xml i pobieramy zależności - Docker cache'uje tę warstwę.
# Dzięki temu przy zmianie kodu (nie pom.xml) Docker nie pobiera bibliotek ponownie.
COPY pom.xml .
RUN mvn dependency:go-offline -q

COPY src ./src
RUN mvn package -DskipTests -q

# ---- Etap 2: obraz produkcyjny ----
# Minimalne JRE (Alpine = mały obraz ~200MB zamiast ~600MB)
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
