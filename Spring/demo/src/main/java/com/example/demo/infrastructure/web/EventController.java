package com.example.demo.infrastructure.web;

import com.example.demo.application.service.EventQueryService;
import com.example.demo.domain.entity.HospitalEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * REST Controller để query và xem events đã lưu trong MongoDB
 */
@Slf4j
@RestController
@RequestMapping("/api/events")
@RequiredArgsConstructor
public class EventController {

    private final EventQueryService eventQueryService;

    /**
     * Lấy tất cả events với pagination
     */
    @GetMapping
    public ResponseEntity<Page<HospitalEvent>> getAllEvents(Pageable pageable) {
        log.info("📋 Getting all events with pagination");
        Page<HospitalEvent> events = eventQueryService.getAllEvents(pageable);
        return ResponseEntity.ok(events);
    }

    /**
     * Tìm events theo eventType
     */
    @GetMapping("/type/{eventType}")
    public ResponseEntity<List<HospitalEvent>> getEventsByType(@PathVariable String eventType) {
        log.info("🔍 Getting events by type: {}", eventType);
        List<HospitalEvent> events = eventQueryService.getEventsByType(eventType);
        return ResponseEntity.ok(events);
    }

    /**
     * Tìm events theo sourceService
     */
    @GetMapping("/service/{sourceService}")
    public ResponseEntity<List<HospitalEvent>> getEventsByService(@PathVariable String sourceService) {
        log.info("🔍 Getting events by service: {}", sourceService);
        List<HospitalEvent> events = eventQueryService.getEventsByService(sourceService);
        return ResponseEntity.ok(events);
    }

    /**
     * Tìm events theo userId
     */
    @GetMapping("/user/{userId}")
    public ResponseEntity<List<HospitalEvent>> getEventsByUser(@PathVariable String userId) {
        log.info("🔍 Getting events by user: {}", userId);
        List<HospitalEvent> events = eventQueryService.getEventsByUser(userId);
        return ResponseEntity.ok(events);
    }

    /**
     * Tìm events theo traceId
     */
    @GetMapping("/trace/{traceId}")
    public ResponseEntity<List<HospitalEvent>> getEventsByTrace(@PathVariable String traceId) {
        log.info("🔍 Getting events by trace: {}", traceId);
        List<HospitalEvent> events = eventQueryService.getEventsByTrace(traceId);
        return ResponseEntity.ok(events);
    }

    /**
     * Tìm events trong khoảng thời gian
     */
    @GetMapping("/period")
    public ResponseEntity<List<HospitalEvent>> getEventsByPeriod(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime startDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime endDate) {

        log.info("🔍 Getting events between {} and {}", startDate, endDate);
        List<HospitalEvent> events = eventQueryService.getEventsByPeriod(startDate, endDate);
        return ResponseEntity.ok(events);
    }

    /**
     * Lấy events có lỗi (FAILED status)
     */
    @GetMapping("/failed")
    public ResponseEntity<List<HospitalEvent>> getFailedEvents() {
        log.info("🔍 Getting failed events");
        List<HospitalEvent> events = eventQueryService.getFailedEvents();
        return ResponseEntity.ok(events);
    }

    /**
     * Search events với nhiều filters
     */
    @GetMapping("/search")
    public ResponseEntity<Page<HospitalEvent>> searchEvents(
            @RequestParam(required = false) String eventType,
            @RequestParam(required = false) String sourceService,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime endDate,
            Pageable pageable) {

        log.info("🔍 Searching events with filters - type: {}, service: {}, period: {} to {}",
                eventType, sourceService, startDate, endDate);

        Page<HospitalEvent> events = eventQueryService.searchEvents(eventType, sourceService, startDate, endDate,
                pageable);
        return ResponseEntity.ok(events);
    }

    /**
     * Lấy thống kê events
     */
    @GetMapping("/statistics")
    public ResponseEntity<Map<String, Object>> getEventStatistics() {
        log.info("📊 Getting event statistics");
        Map<String, Object> statistics = eventQueryService.getEventStatistics();
        return ResponseEntity.ok(statistics);
    }

    /**
     * Lấy một event cụ thể theo ID
     */
    @GetMapping("/{eventId}")
    public ResponseEntity<HospitalEvent> getEventById(@PathVariable String eventId) {
        log.info("🔍 Getting event by ID: {}", eventId);
        return eventQueryService.getEventById(eventId)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    /**
     * Health check endpoint
     */
    @GetMapping("/health")
    public ResponseEntity<Map<String, String>> health() {
        return ResponseEntity.ok(Map.of(
                "status", "UP",
                "service", "hospital-logging-service",
                "timestamp", LocalDateTime.now().toString()));
    }
}
