// auth.js - Complete Authentication Management System

const AUTH_CONFIG = {
    TOKEN_KEY: 'authToken',
    REFRESH_KEY: 'refreshToken',
    USER_DATA_KEY: 'userData',
    TOKEN_EXPIRY_KEY: 'tokenExpiry'
};

class AuthManager {
    constructor() {
        this.refreshTimeout = null;
    }

    // Store tokens and user data after login
    storeAuthData(loginResponse) {
        localStorage.setItem(AUTH_CONFIG.TOKEN_KEY, loginResponse.access);
        localStorage.setItem(AUTH_CONFIG.REFRESH_KEY, loginResponse.refresh);
        
        const userData = {
            user_id: loginResponse.user_id,
            user_type: loginResponse.user_type,
            username: loginResponse.username,
            email: loginResponse.email,
            first_name: loginResponse.first_name,
            last_name: loginResponse.last_name,
            ...this.extractAdditionalData(loginResponse)
        };
        
        localStorage.setItem(AUTH_CONFIG.USER_DATA_KEY, JSON.stringify(userData));
        
        // Calculate and store token expiry (JWT tokens typically expire in 5-60 minutes)
        // We'll refresh 1 minute before expiry
        const expiryTime = Date.now() + (55 * 60 * 1000); // 55 minutes
        localStorage.setItem(AUTH_CONFIG.TOKEN_EXPIRY_KEY, expiryTime.toString());
        
        // Schedule token refresh
        this.scheduleTokenRefresh();
    }

    // Extract additional data based on user type
    extractAdditionalData(loginResponse) {
        const additionalData = {};
        
        if (loginResponse.society_id) {
            additionalData.society_id = loginResponse.society_id;
            additionalData.society_name = loginResponse.society_name;
        }
        
        if (loginResponse.is_primary_admin !== undefined) {
            additionalData.is_primary_admin = loginResponse.is_primary_admin;
        }
        
        if (loginResponse.flat_number) {
            additionalData.flat_number = loginResponse.flat_number;
            additionalData.tower = loginResponse.tower;
        }
        
        if (loginResponse.vendor_id) {
            additionalData.vendor_id = loginResponse.vendor_id;
            additionalData.is_active = loginResponse.is_active;
        }
        
        return additionalData;
    }

    // Get current access token
    getAccessToken() {
        return localStorage.getItem(AUTH_CONFIG.TOKEN_KEY);
    }

    // Get refresh token
    getRefreshToken() {
        return localStorage.getItem(AUTH_CONFIG.REFRESH_KEY);
    }

    // Get user data
    getUserData() {
        const data = localStorage.getItem(AUTH_CONFIG.USER_DATA_KEY);
        return data ? JSON.parse(data) : null;
    }

    // Check if user is authenticated
    isAuthenticated() {
        return !!this.getAccessToken() && !!this.getRefreshToken();
    }

    // Refresh access token
    async refreshAccessToken() {
        const refreshToken = this.getRefreshToken();
        
        if (!refreshToken) {
            this.logout();
            return null;
        }

        try {
            const response = await fetch(`${API_CONFIG.BASE_URL}/auth/token/refresh/`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    refresh: refreshToken
                })
            });

            if (response.ok) {
                const data = await response.json();
                localStorage.setItem(AUTH_CONFIG.TOKEN_KEY, data.access);
                
                // Update expiry time
                const expiryTime = Date.now() + (55 * 60 * 1000);
                localStorage.setItem(AUTH_CONFIG.TOKEN_EXPIRY_KEY, expiryTime.toString());
                
                // Schedule next refresh
                this.scheduleTokenRefresh();
                
                return data.access;
            } else {
                // Refresh token is invalid or expired
                this.logout();
                return null;
            }
        } catch (error) {
            console.error('Error refreshing token:', error);
            this.logout();
            return null;
        }
    }

    // Schedule automatic token refresh
    scheduleTokenRefresh() {
        // Clear any existing timeout
        if (this.refreshTimeout) {
            clearTimeout(this.refreshTimeout);
        }

        const expiryTime = localStorage.getItem(AUTH_CONFIG.TOKEN_EXPIRY_KEY);
        if (!expiryTime) return;

        const timeUntilRefresh = parseInt(expiryTime) - Date.now() - (60 * 1000); // Refresh 1 min before expiry
        
        if (timeUntilRefresh > 0) {
            this.refreshTimeout = setTimeout(() => {
                this.refreshAccessToken();
            }, timeUntilRefresh);
        } else {
            // Token is about to expire or already expired, refresh immediately
            this.refreshAccessToken();
        }
    }

    // Logout user
    async logout() {
        const refreshToken = this.getRefreshToken();
        
        // Call backend logout API to blacklist refresh token
        if (refreshToken) {
            try {
                await fetch(`${API_CONFIG.BASE_URL}/api/logout/`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${this.getAccessToken()}`
                    },
                    body: JSON.stringify({
                        refresh: refreshToken
                    })
                });
            } catch (error) {
                console.error('Logout API error:', error);
                // Continue with local logout even if API call fails
            }
        }
        
        // Clear local storage
        localStorage.removeItem(AUTH_CONFIG.TOKEN_KEY);
        localStorage.removeItem(AUTH_CONFIG.REFRESH_KEY);
        localStorage.removeItem(AUTH_CONFIG.USER_DATA_KEY);
        localStorage.removeItem(AUTH_CONFIG.TOKEN_EXPIRY_KEY);
        
        if (this.refreshTimeout) {
            clearTimeout(this.refreshTimeout);
        }

        // Redirect to login page
        window.location.href = '/login.html';
    }

    // Redirect based on user type
    redirectToDashboard() {
        const userData = this.getUserData();
        if (!userData) {
            this.logout();
            return;
        }

        const dashboardMap = {
            'app_admin': 'core/dashboard/app-admin/',
            'society_admin': '/core/dashboard/society-admin/',
            'resident': '/core/dashboard/resident/',
            'vendor': '/vendor_dashboard.html',
            'security': '/security_dashboard.html'
        };

        const dashboardUrl = dashboardMap[userData.user_type] || '/dashboard.html';
        window.location.href = dashboardUrl;
    }

    // Make authenticated API request
    async apiRequest(url, options = {}) {
        let token = this.getAccessToken();

        if (!token) {
            this.logout();
            throw new Error('No authentication token');
        }

        // Set default headers
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            ...options.headers
        };

        try {
            let response = await fetch(url, {
                ...options,
                headers
            });

            // If token expired, try to refresh
            if (response.status === 401) {
                token = await this.refreshAccessToken();
                
                if (token) {
                    // Retry request with new token
                    headers.Authorization = `Bearer ${token}`;
                    response = await fetch(url, {
                        ...options,
                        headers
                    });
                } else {
                    throw new Error('Authentication failed');
                }
            }

            return response;
        } catch (error) {
            console.error('API request error:', error);
            throw error;
        }
    }
}

// Create global instance
const authManager = new AuthManager();

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    // If authenticated, schedule token refresh
    if (authManager.isAuthenticated()) {
        authManager.scheduleTokenRefresh();
    }
});