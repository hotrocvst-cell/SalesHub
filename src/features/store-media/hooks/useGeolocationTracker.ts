import { useState, useEffect, useRef, useCallback } from 'react';
import type { StoreItem } from '../../../core/lib/storage';
import type { GeoLocationInfo } from '../types';

function calculateDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3; // metres
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
        Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
        Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return Math.round(R * c);
}

/**
 * Dịch ngược tọa độ GPS thực tế sang Số nhà, Tên đường, Phường/Quận
 * (Hoàn toàn độc lập với vị trí ST được chọn trên hệ thống)
 */
async function fetchStreetAddressFromCoords(
    lat: number,
    lon: number,
    signal?: AbortSignal
): Promise<string> {
    // 1. Ưu tiên OpenStreetMap Nominatim (trả về chi tiết số nhà house_number & tên đường road)
    try {
        const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1&accept-language=vi`,
            {
                signal,
                headers: { Accept: 'application/json' }
            }
        );
        if (res.ok) {
            const data = await res.json();
            const addr = data?.address || {};

            const houseNumber = (addr.house_number || '').trim();
            const road = (
                addr.road ||
                addr.pedestrian ||
                addr.footway ||
                addr.path ||
                addr.street ||
                addr.residential ||
                ''
            ).trim();
            const poi = (addr.amenity || addr.building || addr.shop || addr.office || '').trim();
            const ward = (addr.quarter || addr.suburb || addr.neighbourhood || addr.village || '').trim();
            const district = (addr.city_district || addr.town || addr.county || '').trim();
            const city = (addr.city || addr.state || '').trim();

            const streetPart =
                houseNumber && road
                    ? `${houseNumber} ${road}`
                    : road || poi || '';

            const areaParts: string[] = [];
            for (const part of [ward, district || city]) {
                if (part && part !== streetPart && !areaParts.includes(part)) {
                    areaParts.push(part);
                }
            }

            const formatted = [streetPart, ...areaParts].filter(Boolean).join(', ');
            if (formatted) return formatted;

            if (typeof data?.display_name === 'string' && data.display_name.trim()) {
                return data.display_name
                    .split(',')
                    .slice(0, 3)
                    .map((s: string) => s.trim())
                    .filter(Boolean)
                    .join(', ');
            }
        }
    } catch (err: any) {
        if (err?.name === 'AbortError') return '';
    }

    // 2. Dự phòng BigDataCloud nếu Nominatim bị giới hạn hoặc lỗi mạng
    try {
        const geoRes = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=vi`,
            { signal }
        );
        if (geoRes.ok) {
            const geoData = await geoRes.json();
            const locality = (geoData?.locality || geoData?.city || '').trim();
            const province = (geoData?.principalSubdivision || '').trim();
            const parts = [locality, province].filter(
                (p, idx, arr) => Boolean(p) && arr.indexOf(p) === idx
            );
            if (parts.length > 0) return parts.join(', ');
        }
    } catch {
        // Bỏ qua lỗi dự phòng
    }

    return '';
}

export function useGeolocationTracker(selectedStore?: StoreItem | null) {
    const [geoInfo, setGeoInfo] = useState<GeoLocationInfo>({
        latitude: null,
        longitude: null,
        accuracy: null,
        streetAddress: '',
        storeAddress: selectedStore?.address || selectedStore?.name || '',
        distanceToStoreMeters: null,
        isWithinStoreRange: true,
        error: null,
        timestamp: new Date()
    });

    const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

    const watchIdRef = useRef<number | null>(null);
    const lastGeocodedRef = useRef<{ lat: number; lon: number; time: number } | null>(null);
    const geocodeAbortRef = useRef<AbortController | null>(null);
    const latestCoordsRef = useRef<{ lat: number; lon: number } | null>(null);

    const resolveAddressForCoords = useCallback((latitude: number, longitude: number) => {
        lastGeocodedRef.current = { lat: latitude, lon: longitude, time: Date.now() };
        geocodeAbortRef.current?.abort();
        const controller = new AbortController();
        geocodeAbortRef.current = controller;

        return fetchStreetAddressFromCoords(latitude, longitude, controller.signal).then(address => {
            if (controller.signal.aborted || !address) return;
            setGeoInfo(prev => ({
                ...prev,
                streetAddress: address
            }));
        });
    }, []);

    useEffect(() => {
        const storeAddr = selectedStore?.address || selectedStore?.name || '';
        setGeoInfo(prev => ({ ...prev, storeAddress: storeAddr }));
    }, [selectedStore?.address, selectedStore?.name]);

    useEffect(() => {
        if (!navigator.geolocation) {
            setGeoInfo(prev => ({
                ...prev,
                error: 'Thiết bị không hỗ trợ định vị GPS'
            }));
            return;
        }

        const handleSuccess = (pos: GeolocationPosition) => {
            const { latitude, longitude, accuracy } = pos.coords;
            const roundedLat = Number(latitude.toFixed(5));
            const roundedLon = Number(longitude.toFixed(5));
            latestCoordsRef.current = { lat: latitude, lon: longitude };

            let distance: number | null = null;
            let withinRange = true;

            const storeLatMatch = selectedStore?.address?.match(/lat:([0-9.-]+)/i);
            const storeLonMatch = selectedStore?.address?.match(/lon:([0-9.-]+)/i);

            if (storeLatMatch && storeLonMatch) {
                const sLat = parseFloat(storeLatMatch[1]);
                const sLon = parseFloat(storeLonMatch[1]);
                if (!isNaN(sLat) && !isNaN(sLon)) {
                    distance = calculateDistanceMeters(latitude, longitude, sLat, sLon);
                    withinRange = distance <= 150;
                }
            }

            setGeoInfo(prev => ({
                ...prev,
                latitude: roundedLat,
                longitude: roundedLon,
                accuracy: Math.round(accuracy),
                distanceToStoreMeters: distance,
                isWithinStoreRange: withinRange,
                error: null,
                timestamp: new Date()
            }));

            // Chỉ gọi dịch ngược địa chỉ khi chưa có hoặc đã di chuyển >= 20m sau tối thiểu 8 giây
            const now = Date.now();
            const last = lastGeocodedRef.current;
            const movedEnough =
                !last ||
                (calculateDistanceMeters(latitude, longitude, last.lat, last.lon) >= 20 &&
                    now - last.time >= 8000);

            if (movedEnough) {
                resolveAddressForCoords(latitude, longitude);
            }
        };

        const handleError = (err: GeolocationPositionError) => {
            let msg = 'Không thể lấy định vị GPS';
            if (err.code === err.PERMISSION_DENIED) msg = 'Vui lòng cấp quyền vị trí cho trình duyệt';
            else if (err.code === err.POSITION_UNAVAILABLE) msg = 'Tín hiệu GPS yếu';
            else if (err.code === err.TIMEOUT) msg = 'Hết thời gian tìm tín hiệu GPS';

            setGeoInfo(prev => ({
                ...prev,
                error: msg
            }));
        };

        // Bắt đầu theo dõi vị trí GPS với độ chính xác cao
        watchIdRef.current = navigator.geolocation.watchPosition(handleSuccess, handleError, {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 5000
        });

        return () => {
            if (watchIdRef.current !== null) {
                navigator.geolocation.clearWatch(watchIdRef.current);
                watchIdRef.current = null;
            }
            geocodeAbortRef.current?.abort();
        };
    }, [selectedStore?.code, selectedStore?.address, selectedStore?.name, resolveAddressForCoords]);

    // Chủ động làm mới tọa độ GPS (maximumAge: 0) và dịch ngược lại số nhà, tên đường
    const refreshLocation = useCallback(() => {
        if (!navigator.geolocation) {
            setGeoInfo(prev => ({
                ...prev,
                error: 'Thiết bị không hỗ trợ định vị GPS'
            }));
            return;
        }

        setIsRefreshing(true);
        navigator.geolocation.getCurrentPosition(
            async pos => {
                const { latitude, longitude, accuracy } = pos.coords;
                latestCoordsRef.current = { lat: latitude, lon: longitude };

                setGeoInfo(prev => ({
                    ...prev,
                    latitude: Number(latitude.toFixed(5)),
                    longitude: Number(longitude.toFixed(5)),
                    accuracy: Math.round(accuracy),
                    error: null,
                    timestamp: new Date()
                }));

                try {
                    await resolveAddressForCoords(latitude, longitude);
                } finally {
                    setIsRefreshing(false);
                }
            },
            err => {
                let msg = 'Không thể cập nhật định vị GPS';
                if (err.code === err.PERMISSION_DENIED) msg = 'Vui lòng cấp quyền vị trí cho trình duyệt';
                else if (err.code === err.POSITION_UNAVAILABLE) msg = 'Tín hiệu GPS yếu';
                else if (err.code === err.TIMEOUT) msg = 'Hết thời gian tìm tín hiệu GPS';

                setGeoInfo(prev => ({
                    ...prev,
                    error: msg
                }));
                setIsRefreshing(false);
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0
            }
        );
    }, [resolveAddressForCoords]);

    return { geoInfo, isRefreshing, refreshLocation };
}
