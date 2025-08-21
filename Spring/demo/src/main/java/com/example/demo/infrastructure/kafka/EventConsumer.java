package com.example.demo.infrastructure.kafka;

import com.example.demo.application.service.EventLoggingService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.support.Acknowledgment;
import org.springframework.kafka.support.KafkaHeaders;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Component;

import java.util.Map;

/**
 * Kafka Consumer để lắng nghe tất cả events từ topic hospital-events
 * và ghi vào MongoDB thông qua EventLoggingService
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class EventConsumer {

    private final EventLoggingService eventLoggingService;
    private final ObjectMapper objectMapper;

    /**
     * Lắng nghe tất cả events từ topic hospital-events
     */
    @KafkaListener(topics = "${kafka.topic:hospital-events}", groupId = "${kafka.consumer.group-id:hospital-logging-service}", containerFactory = "kafkaListenerContainerFactory")
    public void consumeHospitalEvent(
            @Payload String eventMessage,
            @Header(value = "headers", required = false) Map<String, Object> headers,
            ConsumerRecord<String, String> record,
            Acknowledgment acknowledgment) {

        log.info("📥 Received event from Kafka - Topic: {}, Partition: {}, Offset: {}",
                record.topic(), record.partition(), record.offset());

        try {
            // Parse JSON event
            JsonNode eventJson = objectMapper.readTree(eventMessage);

            // Log headers để debug
            log.debug("Kafka headers: {}", headers);

            // Xử lý event và lưu vào MongoDB
            eventLoggingService.processAndSaveEvent(eventJson, record, headers);

            // Manual commit sau khi xử lý thành công
            acknowledgment.acknowledge();

            log.info("✅ Successfully processed and saved event: {} from service: {}",
                    eventJson.path("eventType").asText("UNKNOWN"),
                    eventJson.path("sourceService").asText("UNKNOWN"));

        } catch (Exception e) {
            log.error("❌ Error processing event from Kafka: {}", e.getMessage(), e);

            // Log raw message để debug
            log.error("Raw message: {}", eventMessage);
            log.error("Headers: {}", headers);

            // Có thể implement retry logic hoặc dead letter queue ở đây
            // Tạm thời vẫn acknowledge để tránh infinite retry
            acknowledgment.acknowledge();
        }
    }

    /**
     * Consumer cho các topic khác (nếu có)
     */
    @KafkaListener(topics = { "${kafka.topic.auth:auth-events}",
            "${kafka.topic.patient:patient-events}" }, groupId = "${kafka.consumer.group-id:hospital-logging-service}", containerFactory = "kafkaListenerContainerFactory")
    public void consumeSpecificEvents(
            @Payload String eventMessage,
            @Header(KafkaHeaders.RECEIVED_TOPIC) String topic,
            @Header(value = "headers", required = false) Map<String, Object> headers,
            ConsumerRecord<String, String> record,
            Acknowledgment acknowledgment) {

        log.info("📥 Received specific event from topic: {}", topic);

        try {
            JsonNode eventJson = objectMapper.readTree(eventMessage);

            // Xử lý event dựa trên topic
            eventLoggingService.processSpecificEvent(eventJson, topic, record, headers);

            acknowledgment.acknowledge();

            log.info("✅ Successfully processed specific event from topic: {}", topic);

        } catch (Exception e) {
            log.error("❌ Error processing specific event from topic {}: {}", topic, e.getMessage(), e);
            acknowledgment.acknowledge();
        }
    }

    /**
     * Error handler cho Kafka consumer
     */
    @KafkaListener(topics = "${kafka.topic.dlt:hospital-events-dlt}", groupId = "${kafka.consumer.group-id:hospital-logging-service}-dlt", containerFactory = "kafkaListenerContainerFactory")
    public void consumeDeadLetterTopic(
            @Payload String eventMessage,
            @Header(value = "headers", required = false) Map<String, Object> headers,
            ConsumerRecord<String, String> record,
            Acknowledgment acknowledgment) {

        log.warn("💀 Received event from Dead Letter Topic - Topic: {}, Partition: {}, Offset: {}",
                record.topic(), record.partition(), record.offset());

        try {
            // Log failed event để có thể manual process sau
            eventLoggingService.logFailedEvent(eventMessage, record, headers);
            acknowledgment.acknowledge();

        } catch (Exception e) {
            log.error("❌ Error processing dead letter event: {}", e.getMessage(), e);
            acknowledgment.acknowledge();
        }
    }
}
