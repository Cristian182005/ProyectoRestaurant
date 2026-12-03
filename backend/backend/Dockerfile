# Build stage — Maven wrapper (solo script, sin jar en el repo)
FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /app

COPY .mvn/ .mvn
COPY mvnw pom.xml ./
RUN chmod +x mvnw

# Descarga de dependencias primero (capa cacheada si no cambia pom.xml)
RUN ./mvnw -B dependency:go-offline || true

COPY src ./src
RUN ./mvnw -B clean package -DskipTests

# Runtime stage — JRE mínimo, usuario no root (Render)
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY --from=build /app/target/*.jar app.jar

USER appuser
EXPOSE 8080

# -Xmx380m: tope de heap acorde al contenedor de Render (512 MB)
ENTRYPOINT ["java", "-Xmx380m", "-jar", "app.jar"]
