(function () {
    'use strict';

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const frameFade = 260;
    const firstPaintDelay = 240;
    const loadLimit = 12000;

    function loadGoogleMaps(key, onFailure) {
        const uri = new URL('https://maps.googleapis.com/maps/api/js');
        uri.search = new URLSearchParams({
            key, loading: 'async', callback: 'rodaGoogleMapsLoaded', v: 'quarterly',
            language: document.documentElement.lang, region: 'MY'
        });
        return new Promise((resolve, reject) => {
            window.gm_authFailure = onFailure;
            window.rodaGoogleMapsLoaded = () => {
                window.google.maps.importLibrary('maps').then(resolve, reject);
            };
            const script = document.createElement('script');
            script.src = uri.href;
            script.async = true;
            script.referrerPolicy = 'strict-origin-when-cross-origin';
            script.onerror = reject;
            document.head.append(script);
        });
    }

    function createCameraMap(viewport, key, onReady, onFailure) {
        const toLatLng = ([lat, lng]) => ({ lat, lng });
        let view;
        let layer;
        let sdk;
        let sdkStarted = false;
        let map;
        let marker;
        let ready = false;
        let failed = false;
        let timeout;
        let motion;

        function move(next, animate) {
            cancelAnimationFrame(motion);
            const center = toLatLng(next.center);
            const zoom = next.zoom;
            marker.setVisible(Boolean(next.marker));
            if (next.marker) marker.setCenter(toLatLng(next.marker));
            layer.setAttribute('aria-label', next.title);
            if (!animate || reducedMotion.matches) {
                map.moveCamera({ center, zoom });
                return;
            }
            const start = map.getCenter().toJSON();
            const startZoom = map.getZoom();
            const startTime = performance.now();
            const tick = now => {
                const fraction = Math.min((now - startTime) / 640, 1);
                const eased = 1 - (1 - fraction) ** 3;
                map.moveCamera({
                    center: {
                        lat: start.lat + (center.lat - start.lat) * eased,
                        lng: start.lng + (center.lng - start.lng) * eased
                    },
                    zoom: startZoom + (zoom - startZoom) * eased
                });
                if (fraction < 1) motion = requestAnimationFrame(tick);
            };
            motion = requestAnimationFrame(tick);
        }

        function reveal() {
            if (!view || failed) return;
            layer.inert = false;
            layer.removeAttribute('aria-hidden');
            layer.setAttribute('data-map-current', '');
            onReady();
        }

        function initialise() {
            layer = document.createElement('div');
            layer.className = 'pickup-map-native';
            layer.setAttribute('role', 'region');
            layer.setAttribute('aria-hidden', 'true');
            layer.inert = true;
            viewport.append(layer);
            map = new sdk.Map(layer, {
                center: toLatLng(view.center), zoom: view.zoom, mapTypeId: 'hybrid',
                gestureHandling: 'cooperative', isFractionalZoomEnabled: true, streetViewControl: false
            });
            marker = new sdk.Circle({
                map, radius: 17, clickable: false, fillColor: '#edb33f', fillOpacity: 1,
                strokeColor: '#fff', strokeOpacity: 1, strokeWeight: 2
            });
            move(view, false);
            map.addListener('dragstart', () => cancelAnimationFrame(motion));
            const initialTiles = map.addListener('tilesloaded', () => {
                initialTiles.remove();
                ready = true;
                clearTimeout(timeout);
                reveal();
            });
        }

        function close() {
            clearTimeout(timeout);
            cancelAnimationFrame(motion);
            view = null;
            if (layer) {
                layer.inert = true;
                layer.setAttribute('aria-hidden', 'true');
                layer.removeAttribute('data-map-current');
            }
        }

        function fail() {
            if (failed) return;
            failed = true;
            close();
            layer?.remove();
            onFailure();
        }

        function show(next) {
            if (failed) return false;
            if (!view && !ready) timeout = setTimeout(fail, loadLimit);
            const animate = Boolean(view) && ready;
            view = next;
            if (map) {
                move(view, animate);
                if (ready) reveal();
            } else if (sdk) {
                initialise();
            } else if (!sdkStarted) {
                sdkStarted = true;
                loadGoogleMaps(key, fail).then(imported => {
                    sdk = imported;
                    if (view && !failed) initialise();
                }).catch(fail);
            }
            return true;
        }

        return { show, close };
    }

    window.rodaCreatePickupMap = function (viewport, { loading, unavailable, useCamera = true }) {
        let visibleFrame;
        let loadingFrame;
        let loadTimer;
        let paintTimer;
        let retiringFrame;
        let retireTimer;
        let requestedView;
        const key = useCamera && document.querySelector('meta[name="roda-google-maps-browser-key"]')?.content;
        const camera = key ? createCameraMap(viewport, key, () => {
            clearEmbeds();
            loading.hidden = true;
        }, () => {
            if (requestedView) showEmbed(requestedView);
        }) : null;

        function discardPending() {
            clearTimeout(loadTimer);
            clearTimeout(paintTimer);
            loadingFrame?.remove();
            loadingFrame = null;
        }

        function discardRetiring() {
            clearTimeout(retireTimer);
            retiringFrame?.remove();
            retiringFrame = null;
        }

        function expose(frame) {
            frame.inert = false;
            frame.removeAttribute('aria-hidden');
        }

        function obscure(frame) {
            frame.inert = true;
            frame.setAttribute('aria-hidden', 'true');
        }

        function showEmbed({ query, zoom, title }) {
            const uri = new URL('https://maps.google.com/maps');
            uri.search = new URLSearchParams({ q: query, z: zoom, t: 'h', output: 'embed' });
            if (loadingFrame?.src === uri.href) {
                loadingFrame.title = title;
                return;
            }

            discardPending();
            discardRetiring();
            unavailable.hidden = true;
            if (visibleFrame?.src === uri.href) {
                visibleFrame.title = title;
                expose(visibleFrame);
                loading.hidden = true;
                return;
            }

            const incoming = document.createElement('iframe');
            incoming.title = title;
            incoming.referrerPolicy = 'no-referrer';
            incoming.allowFullscreen = true;
            obscure(incoming);
            if (visibleFrame) obscure(visibleFrame);
            loadingFrame = incoming;
            loading.hidden = false;

            loadTimer = setTimeout(() => {
                discardPending();
                visibleFrame?.remove();
                visibleFrame = null;
                loading.hidden = true;
                unavailable.hidden = false;
            }, loadLimit);
            incoming.addEventListener('load', () => {
                if (loadingFrame !== incoming) return;
                // Google paints the embedded imagery after the frame's document loads.
                paintTimer = setTimeout(() => {
                    if (loadingFrame !== incoming) return;
                    clearTimeout(loadTimer);
                    retiringFrame = visibleFrame;
                    visibleFrame = incoming;
                    loadingFrame = null;
                    loading.hidden = true;
                    expose(incoming);
                    incoming.setAttribute('data-map-current', '');
                    if (reducedMotion.matches) discardRetiring();
                    else retireTimer = setTimeout(discardRetiring, frameFade);
                }, firstPaintDelay);
            }, { once: true });
            incoming.src = uri.href;
            viewport.append(incoming);
        }

        function clearEmbeds() {
            discardPending();
            discardRetiring();
            visibleFrame?.remove();
            visibleFrame = null;
        }

        function show(view) {
            requestedView = view;
            loading.hidden = false;
            unavailable.hidden = true;
            if (view.center && camera?.show(view)) return;
            camera?.close();
            showEmbed(view);
        }

        function close() {
            requestedView = null;
            camera?.close();
            clearEmbeds();
            loading.hidden = unavailable.hidden = true;
        }

        return { show, close };
    };
})();
