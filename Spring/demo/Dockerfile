# Multi-stage build
# Stage 1: Build the application
FROM maven:3.9.6-eclipse-temurin-21 AS builder

# Set the working directory
WORKDIR /app

# Copy the pom.xml and source code
# First copy only the POM file to leverage Docker cache
COPY pom.xml ./
# Then copy the rest of the source code
COPY src ./src
COPY mvnw ./
COPY mvnw.cmd ./
COPY .mvn ./.mvn

# Make mvnw executable
RUN chmod +x ./mvnw

# Build the application
RUN ./mvnw clean package -DskipTests

# Stage 2: Create the runtime image
FROM eclipse-temurin:21-jre-jammy

# Install curl for health check
RUN apt-get update && apt-get install -y curl && rm -rf /var/lib/apt/lists/*

# Set the working directory
WORKDIR /app

# Copy the JAR from the builder stage
COPY --from=builder /app/target/*.jar app.jar

# Create a non-root user
RUN groupadd -r appuser && useradd -r -g appuser appuser
RUN chown -R appuser:appuser /app

# Switch to non-root user
USER appuser

# Expose the port
EXPOSE 8081

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=60s --retries=3 \
  CMD curl -f http://localhost:8081/actuator/health || exit 1

# Set environment variables
ENV SPRING_DATA_MONGODB_URI=mongodb://admin:anhchi7103@mongodb-service.default.svc.cluster.local:27017
ENV SPRING_DATA_MONGODB_DATABASE=hospital_logs

# Run the application
ENTRYPOINT ["java", "-jar", "app.jar"]
