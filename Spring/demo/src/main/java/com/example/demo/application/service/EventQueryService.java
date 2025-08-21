package com.example.demo.application.service;

import com.example.demo.domain.entity.HospitalEvent;
import com.example.demo.infrastructure.repository.HospitalEventRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Service để query và thống kê events từ MongoDB
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class EventQueryService {
    
    private final HospitalEventRepository eventRepository;
    
    /**
     * Lấy tất cả events với pagination
     */
    public Page<HospitalEvent> getAllEvents(Pageable pageable) {
        return eventRepository.findAll(pageable);
    }
    
    /**
     * Tìm events theo eventType
     */
    public List<HospitalEvent> getEventsByType(String eventType) {
        return eventRepository.findByEventTypeOrderByTimestampDesc(eventType);
    }
    
    /**
     * Tìm events theo sourceService
     */
    public List<HospitalEvent> getEventsByService(String sourceService) {
        return eventRepository.findBySourceServiceOrderByTimestampDesc(sourceService);
    }
    
    /**
     * Tìm events theo userId
     */
    public List<HospitalEvent> getEventsByUser(String userId) {
        return eventRepository.findByUserIdOrderByTimestampDesc(userId);
    }
    
    /**
     * Tìm events theo traceId
     */
    public List<HospitalEvent> getEventsByTrace(String traceId) {
        return eventRepository.findByTraceIdOrderByTimestampDesc(traceId);
    }
    
    /**
     * Tìm events trong khoảng thời gian
     */
    public List<HospitalEvent> getEventsByPeriod(LocalDateTime startDate, LocalDateTime endDate) {
        return eventRepository.findByTimestampBetweenOrderByTimestampDesc(startDate, endDate);
    }
    
    /**
     * Lấy events có lỗi (FAILED status)
     */
    public List<HospitalEvent> getFailedEvents() {
        Pageable pageable = PageRequest.of(0, 100, Sort.by("timestamp").descending());
        return eventRepository.findByStatusOrderByTimestampDesc("FAILED", pageable);
    }
    
    /**
     * Search events với nhiều filters
     */
    public Page<HospitalEvent> searchEvents(String eventType, String sourceService, 
                                          LocalDateTime startDate, LocalDateTime endDate, 
                                          Pageable pageable) {
        
        if (eventType != null && sourceService != null && startDate != null && endDate != null) {
            return eventRepository.findEventsWithFilters(eventType, sourceService, startDate, endDate, pageable);
        }
        
        // Fallback to simple queries if not all filters provided
        if (eventType != null) {
            List<HospitalEvent> events = getEventsByType(eventType);
            return new org.springframework.data.domain.PageImpl<>(events, pageable, events.size());
        }
        
        if (sourceService != null) {
            List<HospitalEvent> events = getEventsByService(sourceService);
            return new org.springframework.data.domain.PageImpl<>(events, pageable, events.size());
        }
        
        return getAllEvents(pageable);
    }
    
    /**
     * Lấy event theo ID
     */
    public Optional<HospitalEvent> getEventById(String eventId) {
        return eventRepository.findById(eventId);
    }
    
    /**
     * Lấy thống kê events
     */
    public Map<String, Object> getEventStatistics() {
        Map<String, Object> stats = new HashMap<>();
        
        try {
            // Tổng số events
            long totalEvents = eventRepository.count();
            stats.put("totalEvents", totalEvents);
            
            // Số events thành công và thất bại
            long successEvents = eventRepository.countByStatus("SUCCESS");
            long failedEvents = eventRepository.countByStatus("FAILED");
            long processingEvents = eventRepository.countByStatus("PROCESSING");
            
            stats.put("successEvents", successEvents);
            stats.put("failedEvents", failedEvents);
            stats.put("processingEvents", processingEvents);
            
            // Tỷ lệ thành công
            if (totalEvents > 0) {
                double successRate = (double) successEvents / totalEvents * 100;
                stats.put("successRate", String.format("%.2f%%", successRate));
            } else {
                stats.put("successRate", "0.00%");
            }
            
            // Events theo service
            List<HospitalEvent> allEvents = eventRepository.findAll();
            Map<String, Long> eventsByService = new HashMap<>();
            Map<String, Long> eventsByType = new HashMap<>();
            
            for (HospitalEvent event : allEvents) {
                // Count by service
                String service = event.getSourceService();
                eventsByService.put(service, eventsByService.getOrDefault(service, 0L) + 1);
                
                // Count by type
                String type = event.getEventType();
                eventsByType.put(type, eventsByType.getOrDefault(type, 0L) + 1);
            }
            
            stats.put("eventsByService", eventsByService);
            stats.put("eventsByType", eventsByType);
            
            // Recent activity (events trong 1 giờ qua)
            LocalDateTime oneHourAgo = LocalDateTime.now().minusHours(1);
            List<HospitalEvent> recentEvents = eventRepository.findByTimestampBetweenOrderByTimestampDesc(
                oneHourAgo, LocalDateTime.now());
            stats.put("recentEventsCount", recentEvents.size());
            
            log.debug("📊 Generated event statistics: {} total events", totalEvents);
            
        } catch (Exception e) {
            log.error("❌ Error generating statistics: {}", e.getMessage(), e);
            stats.put("error", "Failed to generate statistics: " + e.getMessage());
        }
        
        stats.put("timestamp", LocalDateTime.now().toString());
        
        return stats;
    }
    
    /**
     * Xóa events cũ để tiết kiệm storage
     */
    public void cleanupOldEvents(int daysToKeep) {
        try {
            LocalDateTime cutoffDate = LocalDateTime.now().minusDays(daysToKeep);
            eventRepository.deleteByTimestampBefore(cutoffDate);
            log.info("🧹 Cleaned up events older than {} days", daysToKeep);
        } catch (Exception e) {
            log.error("❌ Error cleaning up old events: {}", e.getMessage(), e);
        }
    }
}
