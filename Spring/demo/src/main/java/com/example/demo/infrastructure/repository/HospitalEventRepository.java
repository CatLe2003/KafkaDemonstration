package com.example.demo.infrastructure.repository;

import com.example.demo.domain.entity.HospitalEvent;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Repository để thao tác với HospitalEvent trong MongoDB
 */
@Repository
public interface HospitalEventRepository extends MongoRepository<HospitalEvent, String> {

    /**
     * Tìm events theo eventType
     */
    List<HospitalEvent> findByEventTypeOrderByTimestampDesc(String eventType);

    /**
     * Tìm events theo sourceService
     */
    List<HospitalEvent> findBySourceServiceOrderByTimestampDesc(String sourceService);

    /**
     * Tìm events theo userId
     */
    List<HospitalEvent> findByUserIdOrderByTimestampDesc(String userId);

    /**
     * Tìm events theo status
     */
    List<HospitalEvent> findByStatusOrderByTimestampDesc(String status);

    /**
     * Tìm events theo traceId
     */
    List<HospitalEvent> findByTraceIdOrderByTimestampDesc(String traceId);

    /**
     * Tìm events trong khoảng thời gian
     */
    List<HospitalEvent> findByTimestampBetweenOrderByTimestampDesc(
            LocalDateTime startDate,
            LocalDateTime endDate);

    /**
     * Tìm events theo nhiều điều kiện với pagination
     */
    @Query("{'eventType': ?0, 'sourceService': ?1, 'timestamp': {$gte: ?2, $lte: ?3}}")
    Page<HospitalEvent> findEventsWithFilters(
            String eventType,
            String sourceService,
            LocalDateTime startDate,
            LocalDateTime endDate,
            Pageable pageable);

    /**
     * Đếm số lượng events theo status
     */
    long countByStatus(String status);

    /**
     * Đếm số lượng events theo eventType và sourceService
     */
    long countByEventTypeAndSourceService(String eventType, String sourceService);

    /**
     * Tìm events có error (status = FAILED)
     */
    List<HospitalEvent> findByStatusOrderByTimestampDesc(String status, Pageable pageable);

    /**
     * Xóa events cũ hơn số ngày chỉ định
     */
    void deleteByTimestampBefore(LocalDateTime cutoffDate);
}
