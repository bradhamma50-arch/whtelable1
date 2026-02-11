(function () {
    const CONFIG = {
        // UPDATED: This is your placeholder. Replace with Netlify URL.
        APP_URL: 'https://APP_SDOMAIN.netlify.app',
        BUTTON_TEXT: 'Virtual Try-On',
        BUTTON_STYLE: `
      margin-left: 10px;
      padding: 10px 20px;
      background: linear-gradient(45deg, #a855f7, #ec4899);
      color: white;
      border: none;
      border-radius: 5px;
      cursor: pointer;
      font-family: inherit;
      font-weight: bold;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
      transition: transform 0.1s;
      z-index: 9999;
    `,
        MODAL_ID: 'virtual-tryon-modal',
    };

    class VirtualTryOn {
        constructor() {
            // Auto-detect script src to find the base URL if not set
            this.detectBaseUrl();
            this.productImage = null;
            this.init();
        }

        detectBaseUrl() {
            const scripts = document.getElementsByTagName('script');
            for (let script of scripts) {
                if (script.src.includes('tryon.js')) {
                    // If the user hasn't replaced the placeholder, use the script's origin
                    if (CONFIG.APP_URL === 'https://APP_SDOMAIN.netlify.app') {
                        try {
                            const url = new URL(script.src);
                            CONFIG.APP_URL = url.origin;
                        } catch (e) { }
                    }
                    break;
                }
            }
        }

        init() {
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', () => this.start());
            } else {
                this.start();
            }
        }

        start() {
            console.log('Virtual Try-On: Starting detection...');
            this.detectProduct();

            if (this.productImage) {
                console.log('Virtual Try-On: Product detected:', this.productImage);
            } else {
                console.warn('Virtual Try-On: No product image found. Will attempt fallback.');
            }

            this.injectButton();
        }

        detectProduct() {
            // 1. Try JSON-LD (Standard E-commerce)
            // Handles Shopify, WooCommerce often
            const jsonLd = document.querySelector('script[type="application/ld+json"]');
            if (jsonLd) {
                try {
                    const data = JSON.parse(jsonLd.textContent);
                    // Handle arrays, graphs, and direct objects
                    const items = Array.isArray(data) ? data : (data['@graph'] || [data]);
                    const product = items.find(i => i['@type'] === 'Product');

                    if (product && product.image) {
                        this.productImage = Array.isArray(product.image) ? product.image[0] : product.image;
                        // Handle image object structure
                        if (typeof this.productImage === 'object' && this.productImage.url) {
                            this.productImage = this.productImage.url;
                        }
                        return;
                    }
                } catch (e) { }
            }

            // 2. Try OpenGraph (Social Media Standard)
            const ogImage = document.querySelector('meta[property="og:image"]');
            if (ogImage) {
                this.productImage = ogImage.content;
                return;
            }

            // 3. Platform-specific Selectors
            const selectors = [
                '.product-single__photo img', // Shopify
                '.woocommerce-product-gallery__image img', // WooCommerce
                '.gallery-placeholder__image', // Magento
                '.product-image-container img', // Generic
                'img[itemprop="image"]', // Microdata
                '.main-image img', // Common
                '#product-image', // Common IDs
                '.fotorama__img', // Magento 2
                '.zoomImg' // Zoom plugins
            ];

            for (const selector of selectors) {
                const img = document.querySelector(selector);
                if (img && img.src) {
                    this.productImage = img.src;
                    return;
                }
            }

            // 4. Fallback: Largest Image in Top Half
            // This works for custom PHP/HTML sites common in India
            let largestImg = null;
            let maxArea = 0;
            const images = document.getElementsByTagName('img');

            for (let img of images) {
                // Skip small icons, logos, hidden images
                if (img.width < 200 || img.height < 200) continue;

                const rect = img.getBoundingClientRect();
                // Check if visible and in top half of page
                // Also check if src is valid image
                if (rect.top < window.innerHeight && rect.width > 0) {
                    const area = rect.width * rect.height;
                    if (area > maxArea) {
                        maxArea = area;
                        largestImg = img;
                    }
                }
            }

            if (largestImg) {
                this.productImage = largestImg.src;
            }
        }

        injectButton() {
            // Expanded keywords for Indian market (Hinglish/English)
            const keywords = ['add to cart', 'add to bag', 'buy now', 'order', 'shop', 'basket', 'bag', 'khareedein', 'checkout'];
            let targetBtn = null;

            // 1. Selector Search
            const cartSelectors = [
                'form[action*="/cart/add"] [type="submit"]',
                '.single_add_to_cart_button',
                '#AddToCart',
                'button[name="add"]',
                'button[class*="add-to-cart"]',
                '#add-to-cart-button',
                '.btn-cart',
                '.product-form__cart-submit'
            ];

            for (const sel of cartSelectors) {
                const btn = document.querySelector(sel);
                if (btn) {
                    targetBtn = btn;
                    break;
                }
            }

            // 2. Text Search (if selectors fail)
            if (!targetBtn) {
                const buttons = document.querySelectorAll('button, input[type="submit"], a[class*="btn"], div[role="button"]');
                for (const btn of buttons) {
                    // Skip if hidden
                    if (btn.offsetParent === null) continue;

                    if (keywords.some(k => btn.innerText && btn.innerText.toLowerCase().includes(k))) {
                        targetBtn = btn;
                        break;
                    }
                }
            }

            // Create Button
            const tryOnBtn = document.createElement('button');
            tryOnBtn.innerText = CONFIG.BUTTON_TEXT;
            tryOnBtn.style.cssText = CONFIG.BUTTON_STYLE;
            tryOnBtn.onclick = (e) => {
                e.preventDefault();
                this.openModal();
            };

            if (targetBtn) {
                // Inject next to Add to Cart
                // Check if parent is flex, if so, insert inside
                try {
                    targetBtn.parentNode.insertBefore(tryOnBtn, targetBtn.nextSibling);
                } catch (e) {
                    // If insertion fails, fallback to body
                    targetBtn = null;
                }
            }

            if (!targetBtn) {
                // 3. Fallback: Floating Button
                // Essential for custom sites where button structure varies
                console.warn('Virtual Try-On: "Add to Cart" not found. Using floating button.');
                tryOnBtn.style.position = 'fixed';
                tryOnBtn.style.bottom = '20px';
                tryOnBtn.style.right = '20px';
                tryOnBtn.style.zIndex = '99999';
                tryOnBtn.style.marginLeft = '0';
                tryOnBtn.style.boxShadow = '0 10px 15px -3px rgba(0, 0, 0, 0.3)';
                document.body.appendChild(tryOnBtn);
            }
        }

        openModal() {
            if (document.getElementById(CONFIG.MODAL_ID)) return;

            const modal = document.createElement('div');
            modal.id = CONFIG.MODAL_ID;
            modal.style.cssText = `
        position: fixed;
        top: 0; left: 0; width: 100vw; height: 100vh;
        background: rgba(0,0,0,0.4);
        backdrop-filter: blur(5px);
        z-index: 100000;
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0;
        transition: opacity 0.3s ease;
      `;

            // Pass the product image if we found one
            // If we didn't search properly yet, try again now
            if (!this.productImage) this.detectProduct();

            const iframeSrc = `${CONFIG.APP_URL}/index.html?garment=${encodeURIComponent(this.productImage || '')}`;

            const iframe = document.createElement('iframe');
            iframe.src = iframeSrc;
            iframe.style.cssText = `
        width: 90%;
        height: 90%;
        max-width: 1000px;
        max-height: 800px;
        border: none;
        border-radius: 12px;
        background: transparent;
        box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
      `;

            modal.appendChild(iframe);
            document.body.appendChild(modal);

            requestAnimationFrame(() => {
                modal.style.opacity = '1';
            });

            modal.addEventListener('click', (e) => {
                if (e.target === modal) this.closeModal(modal);
            });

            window.addEventListener('message', this.handleMessage);
        }

        closeModal(modal) {
            modal.style.opacity = '0';
            setTimeout(() => {
                if (modal.parentNode) modal.parentNode.removeChild(modal);
            }, 300);
            window.removeEventListener('message', this.handleMessage);
        }

        handleMessage = (event) => {
            if (event.data && event.data.type === 'CLOSE_TRYON') {
                const modal = document.getElementById(CONFIG.MODAL_ID);
                if (modal) this.closeModal(modal);
            }
        }
    }

    new VirtualTryOn();
})();
