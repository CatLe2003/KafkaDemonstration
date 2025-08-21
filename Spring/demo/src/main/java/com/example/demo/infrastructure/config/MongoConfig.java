package com.example.demo.infrastructure.config;

import com.mongodb.ConnectionString;
import com.mongodb.MongoClientSettings;
import com.mongodb.client.MongoClient;
import com.mongodb.client.MongoClients;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.mongodb.config.AbstractMongoClientConfiguration;
import org.springframework.data.mongodb.repository.config.EnableMongoRepositories;

/**
 * MongoDB Configuration
 */
@Slf4j
@Configuration
@EnableMongoRepositories(basePackages = "com.example.demo.infrastructure.repository")
public class MongoConfig extends AbstractMongoClientConfiguration {

    @Value("${spring.data.mongodb.database:hospital_logs}")
    private String databaseName;
    
    @Value("${spring.data.mongodb.uri:mongodb://admin:anhchi7103@mongodb-service.default.svc.cluster.local:27017}")
    private String mongoUri;

    @Override
    protected String getDatabaseName() {
        log.info("🔧 MongoDB configured with database: {}", databaseName);
        return databaseName != null ? databaseName : "hospital_logs";
    }
    
    @Bean
    @Override
    public MongoClient mongoClient() {
        log.info("🔧 MongoDB configured with URI: {}", mongoUri);
        ConnectionString connectionString = new ConnectionString(mongoUri);
        MongoClientSettings mongoClientSettings = MongoClientSettings.builder()
            .applyConnectionString(connectionString)
            .build();
        return MongoClients.create(mongoClientSettings);
    }
}
