# One image: the Spring Boot service, with the built web app inside it.
FROM node:22-alpine AS web
WORKDIR /src
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/
RUN npm ci
COPY frontend frontend
RUN npm run build:web

FROM maven:3.9-eclipse-temurin-21 AS api
WORKDIR /src
COPY backend/pom.xml backend/.mvn/mirror-settings.xml ./
COPY backend/src src
COPY --from=web /src/frontend/dist src/main/resources/static
# Maven Central rate-limits shared build servers, so fall back to a mirror if it refuses.
RUN mvn -B -ntp -DskipTests package \
 || mvn -B -ntp -DskipTests -s mirror-settings.xml package
RUN java -Djarmode=tools -jar target/*.jar extract --destination /app \
 && mv /app/*.jar /app/app.jar

FROM eclipse-temurin:21-jre-noble
WORKDIR /app
COPY --from=api /app .
RUN useradd --system app && chown app /app
USER app
ENV SPRING_PROFILES_ACTIVE=prod
# Sized for a 512 MB, fraction-of-a-CPU instance: small heap, cheap GC, fast start.
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=50 -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xss512k"
# Start once without a database and save the loaded classes, which makes real starts much faster.
RUN DB_URL=jdbc:postgresql://none/none DB_USER=none DB_PASSWORD=none JWT_SECRET=build-time-only-not-used-at-runtime \
    java -XX:ArchiveClassesAtExit=app.jsa -Dspring.context.exit=onRefresh \
      -Dspring.flyway.enabled=false -Dspring.jpa.hibernate.ddl-auto=none \
      -Dspring.jpa.database-platform=org.hibernate.dialect.PostgreSQLDialect \
      -Dspring.jpa.properties.hibernate.boot.allow_jdbc_metadata_access=false \
      -jar app.jar && test -s app.jsa
EXPOSE 8080
CMD ["java", "-XX:SharedArchiveFile=app.jsa", "-jar", "app.jar"]
