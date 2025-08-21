package com.example.demo.application.service;

import com.example.demo.domain.entity.HospitalEvent;
import com.example.demo.infrastructure.repository.HospitalEventRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.Map;

/**
 * Service để xử lý và lưu trữ events vào MongoDB
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class EventLoggingService {
    
    private final HospitalEventRepository eventRepository;
    private final ObjectMapper objectMapper;
    
    /**
     * Xử lý và lưu event chính từ Kafka vào MongoDB
     */
    public void processAndSaveEvent(JsonNode eventJson, ConsumerRecord<String, String> record, Map<String, Object> headers) {
        try {
            // Tạo HospitalEvent entity từ JSON
            HospitalEvent hospitalEvent = buildHospitalEventFromJson(eventJson, record, headers);
            
            // Validate event
            if (!isValidEvent(hospitalEvent)) {
                log.warn("Invalid event received, skipping: {}", eventJson.toString());
                return;
            }
            
            // Lưu vào MongoDB
            HospitalEvent savedEvent = eventRepository.save(hospitalEvent);
            
            log.info("Event saved to MongoDB with ID: {} - Type: {} from Service: {}", 
                    savedEvent.getId(), 
                    savedEvent.getEventType(), 
                    savedEvent.getSourceService());
                    
            // Log statistics
            logEventStatistics(savedEvent);
            
        } catch (Exception e) {
            log.error("Error saving event to MongoDB: {}", e.getMessage(), e);
            throw new RuntimeException("Failed to save event", e);
        }
    }
    
    /**
     * Xử lý events từ các topic cụ thể
     */
    public void processSpecificEvent(JsonNode eventJson, String topic, ConsumerRecord<String, String> record, Map<String, Object> headers) {
        try {
            log.info("Processing specific event from topic: {}", topic);
            
            // Xử lý tương tự như event chính
            processAndSaveEvent(eventJson, record, headers);
            
        } catch (Exception e) {
            log.error("Error processing specific event from topic {}: {}", topic, e.getMessage(), e);
            throw e;
        }
    }
    
    /**
     * Log failed events từ Dead Letter Topic
     */
    public void logFailedEvent(String eventMessage, ConsumerRecord<String, String> record, Map<String, Object> headers) {
        try {
            log.warn("Logging failed event from DLT - Topic: {}, Partition: {}, Offset: {}", 
                    record.topic(), record.partition(), record.offset());
            
            // Tạo một event đặc biệt cho failed events
            HospitalEvent failedEvent = HospitalEvent.builder()
                    .eventType("FAILED_EVENT_PROCESSING")
                    .sourceService("hospital-logging-service")
                    .status("FAILED")
                    .message("Failed to process original event")
                    .timestamp(LocalDateTime.now())
                    .data(Map.of(
                        "originalMessage", eventMessage,
                        "failureReason", "Processing failed and sent to DLT",
                        "originalTopic", record.topic()
                    ))
                    .kafkaMetadata(HospitalEvent.KafkaMetadata.builder()
                        .topic(record.topic())
                        .partition(record.partition())
                        .offset(record.offset())
                        .kafkaTimestamp(record.timestamp())
                        .key(record.key())
                        .headers(convertHeaders(headers))
                        .build())
                    .build();
            
            eventRepository.save(failedEvent);
            
            log.info("Failed event logged to MongoDB");
            
        } catch (Exception e) {
            log.error("Error logging failed event: {}", e.getMessage(), e);
        }
    }
    
    /**
     * Build HospitalEvent entity từ JSON data
     */
    private HospitalEvent buildHospitalEventFromJson(JsonNode eventJson, ConsumerRecord<String, String> record, Map<String, Object> headers) {
        try {
            return HospitalEvent.builder()
                    .eventId(eventJson.path("eventId").asText())
                    .eventType(eventJson.path("eventType").asText())
                    .sourceService(eventJson.path("sourceService").asText())
                    .userId(eventJson.path("userId").asText(null))
                    .message(eventJson.path("message").asText())
                    .data(convertJsonNodeToMap(eventJson.path("data")))
                    .status(eventJson.path("status").asText())
                    .traceId(eventJson.path("traceId").asText(null))
                    .correlationId(eventJson.path("correlationId").asText(null))
                    .sessionId(eventJson.path("sessionId").asText(null))
                    .version(eventJson.path("version").asText("1.0"))
                    .environment(eventJson.path("environment").asText())
                    .hostname(eventJson.path("hostname").asText())
                    .pid(eventJson.path("pid").asInt(0))
                    .timestamp(parseTimestamp(eventJson.path("timestamp").asText()))
                    .kafkaMetadata(HospitalEvent.KafkaMetadata.builder()
                        .topic(record.topic())
                        .partition(record.partition())
                        .offset(record.offset())
                        .kafkaTimestamp(record.timestamp())
                        .key(record.key())
                        .headers(convertHeaders(headers))
                        .build())
                    .build();
                    
        } catch (Exception e) {
            log.error("Error building HospitalEvent from JSON: {}", e.getMessage(), e);
            throw new RuntimeException("Failed to build event", e);
        }
    }
    
    /**
     * Validate event data
     */
    private boolean isValidEvent(HospitalEvent event) {
        if (event.getEventType() == null || event.getEventType().isEmpty()) {
            log.warn("Invalid event: missing eventType");
            return false;
        }
        
        if (event.getSourceService() == null || event.getSourceService().isEmpty()) {
            log.warn("Invalid event: missing sourceService");
            return false;
        }
        
        if (event.getTimestamp() == null) {
            log.warn("Invalid event: missing timestamp");
            return false;
        }
        
        return true;
    }
    
    /**
     * Parse timestamp từ ISO string
     */
    private LocalDateTime parseTimestamp(String timestampStr) {
        try {
            if (timestampStr == null || timestampStr.isEmpty()) {
                return LocalDateTime.now();
            }
            
            // Parse ISO 8601 timestamp (từ JavaScript toISOString())
            return LocalDateTime.parse(timestampStr.replace("Z", ""), 
                    DateTimeFormatter.ISO_LOCAL_DATE_TIME);
                    
        } catch (Exception e) {
            log.warn("Failed to parse timestamp: {}, using current time", timestampStr);
            return LocalDateTime.now();
        }
    }
    
    /**
     * Convert Kafka headers sang Map<String, String>
     */
    private Map<String, String> convertHeaders(Map<String, Object> headers) {
        Map<String, String> convertedHeaders = new HashMap<>();
        
        if (headers != null) {
            headers.forEach((key, value) -> {
                if (value != null) {
                    convertedHeaders.put(key, value.toString());
                }
            });
        }
        
        return convertedHeaders;
    }
    
    /**
     * Convert JsonNode to Map<String, Object>
     */
    @SuppressWarnings("unchecked")
    private Map<String, Object> convertJsonNodeToMap(JsonNode jsonNode) {
        try {
            if (jsonNode.isNull() || jsonNode.isMissingNode()) {
                return new HashMap<>();
            }
            return objectMapper.convertValue(jsonNode, Map.class);
        } catch (Exception e) {
            log.warn("Failed to convert JsonNode to Map: {}", e.getMessage());
            return new HashMap<>();
        }
    }
    
    /**
     * Log event statistics
     */
    private void logEventStatistics(HospitalEvent event) {
        try {
            // Đếm số lượng events theo type và service
            long eventTypeCount = eventRepository.countByEventTypeAndSourceService(
                    event.getEventType(), 
                    event.getSourceService()
            );
            
            long failedEventsCount = eventRepository.countByStatus("FAILED");
            
            log.debug("Event Statistics - Type '{}' from '{}': {} total events, {} failed events globally", 
                    event.getEventType(), 
                    event.getSourceService(), 
                    eventTypeCount, 
                    failedEventsCount);
                    
        } catch (Exception e) {
            log.debug("Failed to log statistics: {}", e.getMessage());
        }
    }
}
