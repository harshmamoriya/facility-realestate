# society_mgmt/apps/permissions.py
from rest_framework import permissions

class IsAppAdmin(permissions.BasePermission):
    """
    Custom permission to only allow app admins to access certain views.
    """
    def has_permission(self, request, view):
        return (request.user and 
                request.user.is_authenticated and 
                request.user.user_type == 'app_admin')

class IsSocietyAdmin(permissions.BasePermission):
    """
    Custom permission to only allow society admins to access certain views.
    """
    def has_permission(self, request, view):
        return (request.user and 
                request.user.is_authenticated and 
                request.user.user_type == 'society_admin')

class IsResident(permissions.BasePermission):
    """
    Custom permission to only allow residents to access certain views.
    """
    def has_permission(self, request, view):
        return (request.user and 
                request.user.is_authenticated and 
                request.user.user_type == 'resident')

class IsAppAdminOrSocietyAdmin(permissions.BasePermission):
    """
    Custom permission to allow app admins or society admins.
    """
    def has_permission(self, request, view):
        return (request.user and 
                request.user.is_authenticated and 
                request.user.user_type in ['app_admin', 'society_admin'])

class IsSocietyAdminOrResident(permissions.BasePermission):
    """
    Custom permission to allow society admins or residents.
    """
    def has_permission(self, request, view):
        return (request.user and 
                request.user.is_authenticated and 
                request.user.user_type in ['society_admin', 'resident'])

class IsSameSociety(permissions.BasePermission):
    """
    Custom permission to ensure users can only access data from their own society.
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        
        # App admin can access all
        if request.user.user_type == 'app_admin':
            return True
        
        return True  # Will be handled in has_object_permission
    
    def has_object_permission(self, request, view, obj):
        if not request.user or not request.user.is_authenticated:
            return False
        
        # App admin can access all
        if request.user.user_type == 'app_admin':
            return True
        
        # Get user's society
        user_society = None
        if request.user.user_type == 'society_admin':
            try:
                user_society = request.user.societyadmin.society
            except:
                return False
        elif request.user.user_type == 'resident':
            try:
                user_society = request.user.resident.society
            except:
                return False
        
        # Check if object belongs to same society
        if hasattr(obj, 'society'):
            return obj.society == user_society
        elif hasattr(obj, 'user') and hasattr(obj.user, 'resident'):
            return obj.user.resident.society == user_society
        elif hasattr(obj, 'user') and hasattr(obj.user, 'societyadmin'):
            return obj.user.societyadmin.society == user_society
        
        return False

# Add these permissions to your existing permissions.py

class CanManageServiceRequest(permissions.BasePermission):
    """
    Permission to manage service requests based on user role
    """
    def has_object_permission(self, request, view, obj):
        user = request.user
        
        if not user or not user.is_authenticated:
            return False
        
        # App admin can manage all
        if user.user_type == 'app_admin':
            return True
        
        # Society admin can manage requests in their society
        if user.user_type == 'society_admin':
            try:
                admin_society = user.societyadmin.society
                return obj.society == admin_society
            except:
                return False
        
        # Resident can only manage their own requests
        if user.user_type == 'resident':
            try:
                return obj.resident.user == user
            except:
                return False
        
        return False


class CanViewServiceRequest(permissions.BasePermission):
    """
    Permission to view service requests
    """
    def has_object_permission(self, request, view, obj):
        user = request.user
        
        if not user or not user.is_authenticated:
            return False
        
        # App admin can view all
        if user.user_type == 'app_admin':
            return True
        
        # Society admin can view requests in their society
        if user.user_type == 'society_admin':
            try:
                admin_society = user.societyadmin.society
                return obj.society == admin_society
            except:
                return False
        
        # Resident can view their own requests
        if user.user_type == 'resident':
            try:
                return obj.resident.user == user
            except:
                return False
        
        # Vendor can view assigned requests (future implementation)
        if user.user_type == 'vendor':
            return obj.assigned_vendor and obj.assigned_vendor.user == user
        
        return False



class IsResidentOwner(permissions.BasePermission):
    """
    Permission class to check if user is the document owner (resident).
    """
    
    def has_object_permission(self, request, view, obj):
        # Admin can access any document
        if request.user.user_type == 'society_admin':
            return True
        
        # Resident can only access their own documents
        if request.user.user_type == 'resident':
            return obj.resident.user == request.user
        
        return False
