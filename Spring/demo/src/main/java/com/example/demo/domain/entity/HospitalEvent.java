package com.example.demo.domain.entity;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.index.Indexed;

import java.time.LocalDateTime;
import java.util.Map;

/**
 * Event entity để lưu trữ trong MongoDB
 * Lưu trữ tất cả events từ các microservices khác nhau
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Document(collection = "hospital_events")
public class HospitalEvent {

    @Id
    private String id; // MongoDB _id

    @JsonProperty("eventId")  // JSON từ Express: "eventId"
    @Field("event_id")        // MongoDB field: "event_id"
    private String eventId; // UUID từ Express

    @JsonProperty("eventType")
    @Field("event_type")
    @Indexed
    private String eventType;

    @JsonProperty("sourceService")
    @Field("source_service")
    @Indexed
    private String sourceService;

    @JsonProperty("userId")
    @Field("user_id")
    private String userId;

    @Field("message")
    private String message;

    @Field("data")
    private Map<String, Object> data;

    @Field("status")
    private String status;

    @JsonProperty("traceId")
    @Field("trace_id")
    private String traceId;

    @JsonProperty("correlationId")
    @Field("correlation_id")
    private String correlationId;

    @JsonProperty("sessionId")
    @Field("session_id")
    private String sessionId;

    @Field("version")
    private String version;

    @Field("environment")
    private String environment;

    @Field("hostname")
    private String hostname;

    @Field("pid")
    private Integer pid;

    @Field("timestamp")
    private LocalDateTime timestamp;

    @CreatedDate
    @Field("processed_at")
    private LocalDateTime processedAt;

    @Field("kafka_metadata")
    private KafkaMetadata kafkaMetadata;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class KafkaMetadata {
        private String topic;
        private Integer partition;
        private Long offset;
        private Long kafkaTimestamp;
        private String key;
        private Map<String, String> headers;
    }
}
