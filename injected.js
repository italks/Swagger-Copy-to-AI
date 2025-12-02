(function() {
    console.log('Swagger Copy to AI: Injected script loaded.');

    function getSpec() {
        try {
            // Swagger UI 3.x+ often uses a Redux system under window.ui
            if (window.ui && window.ui.getSystem && typeof window.ui.getSystem === 'function') {
                const system = window.ui.getSystem();
                if (system.specSelectors && system.specSelectors.specJson) {
                    return system.specSelectors.specJson().toJS();
                }
            }

            // Older Swagger UI or alternative mounting
            if (window.ui && window.ui.spec && typeof window.ui.spec().toJS === 'function') {
                return window.ui.spec().toJS();
            }
            
            // Sometimes it is just window.ui.spec object directly (rare but possible)
            if (window.ui && window.ui.spec && typeof window.ui.spec === 'object') {
                 return window.ui.spec;
            }

            // Try Knife4j (Vue version)
            // Often exposed as window.knife4j.data.instance.swaggerData or similar, but less standardized.
            // We will try to look for common Knife4j globals.
            if (window.knife4j && window.knife4j.data && window.knife4j.data.instance) {
                return window.knife4j.data.instance;
            }
            
            // Try older Knife4j / SwaggerBootstrapUi
            if (window.SwaggerBootstrapUi && window.SwaggerBootstrapUi.swagger) {
                return window.SwaggerBootstrapUi.swagger;
            }

        } catch (e) {
            console.error('Error accessing Swagger UI spec:', e);
        }
        return null;
    }

    let attempts = 0;
    const maxAttempts = 40; // Increased to 20 seconds
    let interval = null;

    function startCheck() {
        if (interval) clearInterval(interval);
        attempts = 0;
        
        interval = setInterval(() => {
            attempts++;
            const spec = getSpec();
            
            if (spec && Object.keys(spec).length > 0) {
                console.log('Swagger Copy to AI: Spec found');
                window.postMessage({ type: 'SWAGGER_COPY_DATA', payload: spec }, '*');
                clearInterval(interval);
            } else if (attempts >= maxAttempts) {
                console.log('Swagger Copy to AI: Could not find spec object after retries.');
                clearInterval(interval);
            }
        }, 500);
    }

    startCheck();
    
    // Re-check on hash change (SPA navigation in Knife4j often switches specs)
    window.addEventListener('hashchange', () => {
        console.log('Swagger Copy to AI: Hash changed, re-checking spec...');
        // Give a small delay for the app to update its global state
        setTimeout(startCheck, 1000);
    });

    // --- Network Interception Strategy (Fallback) ---
    // Many modern Swagger UIs (including Knife4j) fetch the JSON via XHR/Fetch.
    // We can sniff these responses to get the spec if global variables fail.
    
    function isSwaggerSpec(data) {
        return data && (data.swagger || data.openapi) && data.paths;
    }

    function broadcastSpec(spec) {
        console.log('Swagger Copy to AI: Spec captured via network interception');
        window.postMessage({ type: 'SWAGGER_COPY_DATA', payload: spec }, '*');
    }

    // Intercept Fetch
    const originalFetch = window.fetch;
    window.fetch = async function(...args) {
        const response = await originalFetch.apply(this, args);
        try {
            const clone = response.clone();
            clone.json().then(data => {
                if (isSwaggerSpec(data)) {
                    broadcastSpec(data);
                }
            }).catch(() => {});
        } catch (e) {
            // Ignore errors in cloning/parsing
        }
        return response;
    };

    // Intercept XHR
    const originalXHR = window.XMLHttpRequest;
    const originalOpen = originalXHR.prototype.open;
    const originalSend = originalXHR.prototype.send;

    window.XMLHttpRequest.prototype.send = function(body) {
        this.addEventListener('load', function() {
            try {
                const contentType = this.getResponseHeader('content-type');
                if (contentType && contentType.includes('json')) {
                    const data = JSON.parse(this.responseText);
                    if (isSwaggerSpec(data)) {
                        broadcastSpec(data);
                    }
                }
            } catch (e) {
                // Ignore
            }
        });
        return originalSend.apply(this, arguments);
    };

})();
