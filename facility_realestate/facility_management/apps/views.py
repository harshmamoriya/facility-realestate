# society_mgmt/apps/views.py
from rest_framework.authtoken.models import Token
from rest_framework.permissions import IsAuthenticated, AllowAny
from django.contrib.auth import login, authenticate, logout
from django.shortcuts import get_object_or_404, render
from .models import *
from .serializers import *
from .permissions import *
from django.db.models import Q, Count, Case, When, IntegerField
from rest_framework import status, generics, permissions, filters, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.utils import timezone
from django.shortcuts import get_object_or_404
from rest_framework_simplejwt.tokens import RefreshToken
from django_filters.rest_framework import DjangoFilterBackend
from django.db import transaction, IntegrityError
from rest_framework.exceptions import PermissionDenied, ValidationError
from django.db.models import Q, Count, Avg
from datetime import datetime, timedelta, time as dt_time
from rest_framework.views import APIView
from rest_framework.decorators import action
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny
from rest_framework_simplejwt.exceptions import TokenError
from django.contrib.auth import logout

from .utils import *

# dashboard views
def home(request):
    return render(request, 'apps/login.html')

def get_active_time_config():
    """Get the active global time slot configuration"""
    return GlobalTimeSlotConfiguration.objects.filter(is_active=True).first()


def generate_time_slots(config):
    """Generate all possible time slots based on configuration"""
    if not config:
        return []
    
    slots = []
    current_time = datetime.combine(datetime.today(), config.start_time)
    end_datetime = datetime.combine(datetime.today(), config.end_time)
    
    while current_time < end_datetime:
        slots.append(current_time.time())
        current_time += timedelta(minutes=config.slot_duration_minutes)
    
    return slots


def check_vendor_available(vendor, service, booking_date, booking_time):
    """
    Check if a vendor is available for a specific date/time/service
    
    Returns: (is_available: bool, reason: str)
    """
    # Check if vendor offers this service
    vendor_service = VendorService.objects.filter(
        vendor=vendor,
        service=service,
        is_available=True
    ).exists()
    
    if not vendor_service:
        return False, "Vendor does not offer this service"
    
    # Check if vendor is active
    if not vendor.is_active:
        return False, "Vendor is inactive"
    
    # Check for existing bookings at this time
    existing_booking = ServiceBooking.objects.filter(
        vendor=vendor,
        booking_date=booking_date,
        booking_time=booking_time,
        status__in=['approved', 'in_progress', 'assigned']
    ).exists()
    
    if existing_booking:
        return False, "Vendor already has a booking at this time"
    
    return True, "Available"

def get_available_vendors_for_slot(service, booking_date, booking_time):
    """Get list of vendors available for a specific slot"""
    
    # Get all vendors offering this service
    vendor_services = VendorService.objects.filter(
        service=service,
        is_available=True,
        vendor__is_active=True
    ).select_related('vendor')
    
    available_vendors = []
    
    for vs in vendor_services:
        is_available, _ = check_vendor_available(
            vs.vendor,
            service,
            booking_date,
            booking_time
        )
        if is_available:
            available_vendors.append(vs.vendor)

    
    return available_vendors

def validate_time_slot_availability(service_id, date_str, time_str):
    """
    Validate if a specific time slot is available for booking
    Returns: (is_valid, message, available_vendors)
    """
    try:
        service = Service.objects.get(id=service_id, is_active=True)
        booking_date = datetime.strptime(date_str, '%Y-%m-%d').date()
        booking_time = datetime.strptime(time_str, '%H:%M').time()
    except Service.DoesNotExist:
        return False, 'Service not found', []
    except ValueError:
        return False, 'Invalid date or time format', []
    
    # Check past date
    if booking_date < timezone.now().date():
        return False, 'Cannot book for past dates', []
    
    # Get configuration
    config = get_active_time_config()
    if not config:
        return False, 'Time slot configuration not set', []
    
    # Check max advance booking
    max_date = timezone.now().date() + timedelta(days=config.max_advance_booking_days)
    if booking_date > max_date:
        return False, f'Cannot book more than {config.max_advance_booking_days} days in advance', []
    
    # Check working day
    day_name = booking_date.strftime('%A')
    working_days = [d.strip() for d in config.working_days.split(',')]
    if day_name not in working_days:
        return False, f'{day_name} is not a working day', []
    
    # Check if time is within working hours
    if booking_time < config.start_time or booking_time > config.end_time:
        return False, f'Time must be between {config.start_time} and {config.end_time}', []
    
    # Check minimum advance booking hours
    slot_datetime = datetime.combine(booking_date, booking_time)
    if timezone.is_naive(slot_datetime):
        slot_datetime = timezone.make_aware(slot_datetime)
    
    min_advance = timezone.now() + timedelta(hours=config.min_advance_booking_hours)
    if slot_datetime < min_advance:
        return False, f'Must book at least {config.min_advance_booking_hours} hours in advance', []
    
    # Check available vendors
    available_vendors = get_available_vendors_for_slot(service, booking_date, booking_time)
    
    if not available_vendors:
        return False, 'No vendors available for this time slot', []
    
    return True, 'Time slot is available', available_vendors

class GlobalTimeSlotConfigCreateView(generics.CreateAPIView):
    """
    Create global time slot configuration (App Admin only)
    POST /api/admin/time-slot-config/
    """
    serializer_class = GlobalTimeSlotConfigurationSerializer
    permission_classes = [IsAppAdmin]
    
    @transaction.atomic
    def perform_create(self, serializer):
        # Deactivate existing configurations
        GlobalTimeSlotConfiguration.objects.filter(is_active=True).update(is_active=False)
        
        # Create new configuration
        serializer.save(created_by=self.request.user)
    
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        
        return Response({
            'message': 'Time slot configuration created successfully',
            'data': serializer.data
        }, status=status.HTTP_201_CREATED)


class GlobalTimeSlotConfigDetailView(generics.RetrieveUpdateAPIView):
    """
    Get or update active time slot configuration
    GET/PUT/PATCH /api/admin/time-slot-config/active/
    """
    serializer_class = GlobalTimeSlotConfigurationSerializer
    permission_classes = [IsAppAdmin]
    
    def get_object(self):
        config = get_active_time_config()
        if not config:
            raise serializers.ValidationError("No active time slot configuration found")
        return config
    
    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        
        return Response({
            'message': 'Time slot configuration updated successfully',
            'data': serializer.data
        })
@api_view(['GET'])
@permission_classes([AllowAny])
def resident_dashboard(request):
    return render(request, 'resident/resident_dashboard.html')
    
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def check_sku_availability(request):
    """
    Check if a SKU is already in use.
    Query Parameters:
        - sku: The SKU code to check (required)
        - exclude_id: Service ID to exclude from check (optional, for updates)
    
    Returns:
        {
            "exists": boolean,
            "available": boolean (inverse of exists),
            "message": string
        }
    """
    
    sku = request.query_params.get('sku', '').strip()
    exclude_id = request.query_params.get('exclude_id')
    
    # Validate SKU parameter
    if not sku:
        return Response(
            {
                "error": "SKU parameter is required",
                "exists": False,
                "available": True
            },
            status=status.HTTP_400_BAD_REQUEST
        )
    
    # Check if SKU exists
    query = Service.objects.filter(sku__iexact=sku)
    
    # Exclude current service if provided (for edit operations)
    if exclude_id:
        query = query.exclude(id=exclude_id)
    
    sku_exists = query.exists()
    
    return Response(
        {
            "exists": sku_exists,
            "available": not sku_exists,
            "sku": sku,
            "message": "SKU already in use" if sku_exists else "SKU is available"
        },
        status=status.HTTP_200_OK
    )


@api_view(['POST'])
@permission_classes([AllowAny])
def login_user(request):
    """
    Login endpoint for all user types
    
    Request Body:
    {
        "username": "user@example.com or username",
        "password": "password123"
    }
    
    Response:
    {
        "message": "Login successful",
        "access": "eyJ...",
        "refresh": "eyJ...",
        "user_id": 1,
        "user_type": "resident",
        "username": "john_doe",
        "email": "john@example.com",
        "first_name": "John",
        "last_name": "Doe",
        ... (additional user-type specific data)
    }
    """
    serializer = LoginSerializer(data=request.data)
    
    if serializer.is_valid():
        user = serializer.validated_data['user']
        
        # Django session login (optional, for session-based auth)
        login(request, user)
        
        # Generate JWT tokens
        refresh = RefreshToken.for_user(user)
        access_token = str(refresh.access_token)
        
        # Base user data
        response_data = {
            'message': 'Login successful',
            'access': access_token,
            'refresh': str(refresh),
            'user_id': user.id,
            'user_type': user.user_type,
            'username': user.username,
            'email': user.email,
            'first_name': user.first_name,
            'last_name': user.last_name,
        }
        
        # Get additional user details based on user type
        additional_data = get_user_type_data(user)
        response_data.update(additional_data)
        
        return Response(response_data, status=status.HTTP_200_OK)
    
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([AllowAny])  # Changed from IsAuthenticated
def logout_user(request):
    """
    Logout endpoint - blacklists the refresh token
    
    Request Body:
    {
        "refresh": "eyJ..."
    }
    
    Response:
    {
        "message": "Logout successful"
    }
    """
    refresh_token = request.data.get('refresh')

    if not refresh_token:
        # No token provided — still log out cleanly
        logout(request)
        return Response(
            {'message': 'Logout successful'}, 
            status=status.HTTP_200_OK
        )

    try:
        token = RefreshToken(refresh_token)
        token.blacklist()
    except TokenError:
        pass  # Token already expired/invalid — ignore, still logout
    except Exception:
        pass  # Any other error — still logout

    logout(request)  # Clear Django session too

    return Response(
        {'message': 'Logout successful'}, 
        status=status.HTTP_200_OK
    )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def refresh_token(request):
    """
    Custom refresh token endpoint (if you need custom logic)
    Otherwise, use rest_framework_simplejwt.views.TokenRefreshView directly
    
    Request Body:
    {
        "refresh": "eyJ..."
    }
    
    Response:
    {
        "access": "eyJ...",
        "refresh": "eyJ..." (optional, if you want to rotate refresh tokens)
    }
    """
    refresh_token = request.data.get('refresh')
    
    if not refresh_token:
        return Response(
            {'error': 'Refresh token is required'}, 
            status=status.HTTP_400_BAD_REQUEST
        )
    
    try:
        refresh = RefreshToken(refresh_token)
        
        # Get new access token
        access_token = str(refresh.access_token)
        
        response_data = {
            'access': access_token,
        }
        
        # Optional: Rotate refresh token (create new refresh token)
        # Uncomment the lines below if you want refresh token rotation
        refresh.set_jti()
        refresh.set_exp()
        response_data['refresh'] = str(refresh)
        
        return Response(response_data, status=status.HTTP_200_OK)
        
    except TokenError as e:
        return Response(
            {'error': 'Invalid or expired refresh token'}, 
            status=status.HTTP_401_UNAUTHORIZED
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_user_profile(request):
    """
    Get current user profile
    
    Response:
    {
        "user_id": 1,
        "user_type": "resident",
        "username": "john_doe",
        "email": "john@example.com",
        "first_name": "John",
        "last_name": "Doe",
        ... (additional user-type specific data)
    }
    """
    user = request.user
    
    response_data = {
        'user_id': user.id,
        'user_type': user.user_type,
        'username': user.username,
        'email': user.email,
        'first_name': user.first_name,
        'last_name': user.last_name,
    }
    
    # Get additional user details based on user type
    additional_data = get_user_type_data(user)
    response_data.update(additional_data)
    
    return Response(response_data, status=status.HTTP_200_OK)


# ============ HELPER FUNCTIONS ============

def get_user_type_data(user):
    """
    Get additional data based on user type
    """
    additional_data = {}
    
    if user.user_type == 'society_admin':
        try:
            society_admin = user.society_admin
            additional_data = {
                'society_id': society_admin.society.id,
                'society_name': society_admin.society.name,
                'is_primary_admin': society_admin.is_primary
            }
        except Exception as e:
            print(f"Error fetching society admin data: {e}")
    
    elif user.user_type == 'resident':
        try:
            resident = user.resident
            additional_data = {
                'society_id': resident.society.id,
                'society_name': resident.society.name,
                'flat_number': resident.flat_number,
                'tower': resident.tower
            }
        except Exception as e:
            print(f"Error fetching resident data: {e}")
    
    elif user.user_type == 'vendor':
        try:
            vendor = user.vendor
            additional_data = {
                'vendor_id': vendor.id,
                'company_name': vendor.company_name if hasattr(vendor, 'company_name') else None,
                'is_active': vendor.is_active
            }
        except Exception as e:
            print(f"Error fetching vendor data: {e}")
    
    elif user.user_type == 'security':
        try:
            security = user.security
            additional_data = {
                'society_id': security.society.id if hasattr(security, 'society') else None,
                'society_name': security.society.name if hasattr(security, 'society') else None,
                'shift': security.shift if hasattr(security, 'shift') else None,
            }
        except Exception as e:
            print(f"Error fetching security data: {e}")
    
    elif user.user_type == 'app_admin':
        additional_data = {
            'is_superuser': user.is_superuser,
            'is_staff': user.is_staff
        }
    
    return additional_data

@api_view(['GET'])
@permission_classes([AllowAny])
def app_admin_dashboard(request):
    """
    Comprehensive dashboard stats for App Admin
    """
    # Basic counts
    total_societies = Society.objects.filter(is_active=True).count()
    active_societies = Society.objects.filter(is_active=True).count()
    total_society_admins = CustomUser.objects.filter(user_type='society_admin', is_active=True).count()
    total_residents = CustomUser.objects.filter(user_type='resident', is_active=True).count()
    total_services = Service.objects.filter(is_active=True).count()
    total_service_categories = ServiceCategory.objects.filter(is_active=True).count()
    total_vendors = Vendor.objects.count()

    # Recent societies
    recent_societies = Society.objects.filter(
        is_active=True
    ).values('id', 'name', 'city', 'state', 'created_at').order_by('-created_at')[:5]

    dashboard_data = {
        "kpi_metrics": {
            "total_societies": total_societies,
            "active_societies": active_societies,
            "total_residents": total_residents,
            "total_society_admins": total_society_admins,
            "total_services": total_services,
            "total_service_categories": total_service_categories,
            "total_vendors": total_vendors,
        },
        "recent_societies": [
            {
                "name": s['name'],
                "city": s['city'],
                "state": s['state'],
                "created_at": s['created_at'].strftime('%Y-%m-%d') if s['created_at'] else ''
            }
            for s in recent_societies
        ],
    }

    if request.accepted_renderer.format == 'html' or 'text/html' in request.META.get('HTTP_ACCEPT', ''):
        return render(request, 'apps/app_admin_base.html', dashboard_data)
    else:
        return Response(dashboard_data)


@api_view(['GET'])
@permission_classes([AllowAny])
def vendor_dashboard(request):
    return render(request, 'apps/vendor_dashboard.html')


@api_view(['GET'])
@permission_classes([AllowAny])
def SocietyViewAll(request):
    # return total societies, total services, active vendors, avg vendor/service
    total_societies = Society.objects.filter(is_active=True).count()
    total_services = Service.objects.filter(is_active=True).count()
    active_vendors = Vendor.objects.filter(is_active=True).count()
    return render(request, 'apps/admin_society.html', {
        'total_societies': total_societies,
        'total_services': total_services,
        'active_vendors': active_vendors
    })

@api_view(['GET'])
@permission_classes([AllowAny])
def ServiceViewAll(request):
    return render(request, 'apps/admin_services.html')

@api_view(['GET'])
@permission_classes([AllowAny])
def VendorsViewAll(request):
    return render(request, 'apps/admin_vendors.html')

@api_view(['GET'])
@permission_classes([AllowAny])
def ReportsView(request):
    return render(request, 'apps/admin_reports.html')

# Resident views
@api_view(['GET'])
@permission_classes([AllowAny])
def ResidentServiceView(request):
    return render(request, 'resident/resident_service.html')

@api_view(['GET'])
@permission_classes([AllowAny])
def societyadmin_dashboard(request):
    return render(request, 'society_admin/societyadmin_dashboard.html')

@api_view(['GET'])
@permission_classes([AllowAny])
def SAResidentViewAll(request):
    return render(request, 'society_admin/resident_view.html')

@api_view(['GET'])
@permission_classes([AllowAny])
def SAComplaintView(request):
    total_complaints = Complaint.objects.count()
    pending = Complaint.objects.filter(status='pending').count()
    resolved = Complaint.objects.filter(status='resolved').count()
    rejected = Complaint.objects.filter(status='rejected').count()

    return render(request, 'society_admin/societyadmin_complaint.html',{
        'total_complaints': total_complaints,
        'pending': pending,
        'resolved': resolved,
        'rejected': rejected
    })

@api_view(['GET'])
@permission_classes([AllowAny])
def SADocView(request):

    return render(request, 'society_admin/societyadmin_doc.html')

# =============================================================================
# APP ADMIN API's
# =============================================================================

# SOCIETY

class SocietyListCreateWithAdminView(generics.ListCreateAPIView):
    """List societies and create society with admin in single request"""
    serializer_class = SocietyWithAdminSerializer
    permission_classes = [IsAppAdmin]

    def get_queryset(self):
        user = self.request.user
        if user.user_type == 'app_admin':
            return Society.objects.filter(is_active=True)
        elif user.user_type == 'society_admin':
            return Society.objects.filter(admins__user=user, is_active=True)
        return Society.objects.none()

    @transaction.atomic
    def perform_create(self, serializer):
        if self.request.user.user_type != 'app_admin':
            raise permissions.PermissionDenied("Only App Admin can create societies")
        serializer.save(created_by=self.request.user)

class SocietyDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    Get detailed information of a specific society
    """

    serializer_class = SocietyWithAdminSerializer
    permission_classes = [IsAppAdmin]
    lookup_field = 'pk'

    def get_queryset(self):        
        return Society.objects.all()
    
    def update(self, request, *args, **kwargs):
        """Update society details"""
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        
        return Response({
            'success': True,
            'message': 'Society updated successfully',
            'data': serializer.data
        })
    
    def destroy(self, request, *args, **kwargs):
        """Delete society - only if no active residents or admins"""
        instance = self.get_object()
        
        # Check for active residents
        active_residents_count = instance.residents.filter(is_active=True).count()
        if active_residents_count > 0:
            return Response({
                'success': False,
                'message': f'Cannot delete society. {active_residents_count} active resident(s) are still associated with this society.',
                'error': 'active_residents_exist'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Check for active society admins
        active_admins_count = instance.admins.filter(user__is_active=True).count()
        if active_admins_count > 0:
            return Response({
                'success': False,
                'message': f'Cannot delete society. {active_admins_count} active admin(s) are still associated with this society.',
                'error': 'active_admins_exist'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Perform deletion
        society_name = instance.name
        self.perform_destroy(instance)
        
        return Response({
            'success': True,
            'message': f'Society "{society_name}" deleted successfully'
        }, status=status.HTTP_200_OK)
    
    def perform_destroy(self, instance):
        """Soft delete or hard delete based on your requirements"""
        # instance.is_active = False
        # instance.save()
        instance.delete()
    
# SERVICE CATEGORY & SERVICE

class ServiceCategoryListCreateView(generics.ListCreateAPIView):
    """
    List all service categories and create new category
    
    GET: List all active categories (filtered by user permissions)
    POST: Create new category (App Admin only)
    """
    serializer_class = ServiceCategorySerializer
    permission_classes = [IsAppAdmin]
    
    def get_queryset(self):
        """Filter categories based on user type"""
        user = self.request.user
        queryset = ServiceCategory.objects.annotate(
            active_service_count=Count('services', filter=Q(services__is_active=True))
        ).select_related('created_by')
        
        if user.user_type == 'app_admin':
            # App admin can see all categories
            return queryset
        elif user.user_type == 'society_admin':
            # Society admin can see categories
            # Adjust based on your actual relationships
            return queryset
        
        return ServiceCategory.objects.none()
    
    def get_queryset_for_list(self):
        """Additional filtering for list view"""
        queryset = self.get_queryset()
        
        # Search by name or description
        search = self.request.query_params.get('search', None)
        if search:
            queryset = queryset.filter(
                Q(name__icontains=search) |
                Q(description__icontains=search)
            )
        
        # Filter by active status
        is_active = self.request.query_params.get('is_active', None)
        if is_active is not None:
            is_active = is_active.lower() == 'true'
            queryset = queryset.filter(is_active=is_active)
        
        return queryset.order_by('name')
    
    def list(self, request, *args, **kwargs):
        """Override list to use filtered queryset"""
        queryset = self.get_queryset_for_list()
        page = self.paginate_queryset(queryset)
        
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)
    
    @transaction.atomic
    def perform_create(self, serializer):
        """Create category with permission check"""
        if self.request.user.user_type != 'app_admin':
            raise permissions.PermissionDenied("Only App Admin can create categories")
        
        serializer.save(created_by=self.request.user)
    
    def create(self, request, *args, **kwargs):
        """Override create to provide better response"""
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        
        return Response(
            {
                'message': 'Category created successfully',
                'data': serializer.data
            },
            status=status.HTTP_201_CREATED
        )

class ServiceCategoryDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    Retrieve, update or delete a service category
    
    GET: Retrieve category details
    PUT/PATCH: Update category (App Admin only)
    DELETE: Hard delete category (App Admin only)
    """
    serializer_class = ServiceCategorySerializer
    permission_classes = [IsAppAdmin]
    lookup_field = 'pk'
    
    def get_queryset(self):
        """Filter categories based on user type"""
        user = self.request.user
        queryset = ServiceCategory.objects.select_related('created_by')
        
        if user.user_type == 'app_admin':
            return queryset
        elif user.user_type == 'society_admin':
            return queryset
        
        return ServiceCategory.objects.none()
    
    @transaction.atomic
    def perform_update(self, serializer):
        """Update category with permission check"""
        if self.request.user.user_type != 'app_admin':
            raise permissions.PermissionDenied("Only App Admin can update categories")
        
        serializer.save()
        
    @transaction.atomic
    def perform_destroy(self, instance):
        """Hard delete category (App Admin only)"""
        if self.request.user.user_type != 'app_admin':
            raise permissions.PermissionDenied("Only App Admin can delete categories")

        # Prevent deletion if category has any services (active or inactive)
        total_services_count = instance.services.count()
        if total_services_count > 0:
            active_count = instance.services.filter(is_active=True).count()
            raise serializers.ValidationError(
                f"Cannot delete category with {total_services_count} service(s) "
                f"({active_count} active). Please delete or reassign all services first."
            )

        # Hard delete from database
        instance.delete()

    def destroy(self, request, *args, **kwargs):
        """Override destroy to provide custom response"""
        try:
            instance = self.get_object()
            self.perform_destroy(instance)
            return Response(
                {'message': 'Category permanently deleted successfully'},
                status=status.HTTP_200_OK
            )
        except serializers.ValidationError as e:
            return Response(
                {'error': str(e)}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        except Exception as e:
            return Response(
                {'error': f'Failed to delete category: {str(e)}'}, 
                status=status.HTTP_400_BAD_REQUEST
            )
    
    def update(self, request, *args, **kwargs):
        """Override update to handle validation errors properly"""
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        
        try:
            serializer.is_valid(raise_exception=True)
            self.perform_update(serializer)
            return Response(serializer.data)
        except serializers.ValidationError as e:
            return Response(e.detail, status=status.HTTP_400_BAD_REQUEST)

class ServiceListCreateView(generics.ListCreateAPIView):
    """
    List all services and create new service
    
    GET: List all active services (filtered by user permissions)
    POST: Create new service (App Admin only)
    """
    serializer_class = ServiceSerializer
    permission_classes = [IsAppAdmin]
    
    def get_queryset(self):
        """Filter services based on user type"""
        user = self.request.user
        queryset = Service.objects.select_related('category', 'created_by')
        
        if user.user_type == 'app_admin':
            # App admin can see all services
            return queryset.filter(is_active=True)
        elif user.user_type == 'society_admin':
            # Society admin can see services in their societies
            # Adjust this based on your actual relationships
            return queryset.filter(
                category__society__admins__user=user,
                is_active=True
            )
        
        return Service.objects.none()
    
    def get_queryset_for_list(self):
        """Additional filtering for list view"""
        queryset = self.get_queryset()
        
        # Filter by category
        category_id = self.request.query_params.get('category', None)
        if category_id:
            queryset = queryset.filter(category_id=category_id)
        
        # Filter by pricing type
        pricing_type = self.request.query_params.get('pricing_type', None)
        if pricing_type:
            queryset = queryset.filter(pricing_type=pricing_type)
        
        # Filter by requires_booking
        # requires_booking = self.request.query_params.get('requires_booking', None)
        # if requires_booking is not None:
        #     requires_booking = requires_booking.lower() == 'true'
        #     queryset = queryset.filter(requires_booking=requires_booking)
        
        # Search by name or SKU
        search = self.request.query_params.get('search', None)
        if search:
            queryset = queryset.filter(
                models.Q(name__icontains=search) |
                models.Q(sku__icontains=search) |
                models.Q(description__icontains=search)
            )
        
        return queryset
    
    def list(self, request, *args, **kwargs):
        """Override list to use filtered queryset"""
        queryset = self.get_queryset_for_list()
        page = self.paginate_queryset(queryset)
        
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)
    
    @transaction.atomic
    def perform_create(self, serializer):
        """Create service with permission check"""
        if self.request.user.user_type != 'app_admin':
            raise permissions.PermissionDenied("Only App Admin can create services")
        
        serializer.save(created_by=self.request.user)
    
    def create(self, request, *args, **kwargs):
        """Override create to provide better response"""
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        
        return Response(
            {
                'message': 'Service created successfully',
                'data': serializer.data
            },
            status=status.HTTP_201_CREATED
        )

class ServiceDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    Retrieve, update or delete a service
    
    GET: Retrieve service details
    PUT/PATCH: Update service (App Admin only)
    DELETE: Soft delete service (App Admin only)
    """
    serializer_class = ServiceSerializer
    permission_classes = [IsAppAdmin]
    lookup_field = 'pk'
    
    def get_queryset(self):
        """Filter services based on user type"""
        user = self.request.user
        queryset = Service.objects.select_related('category', 'created_by')
        
        if user.user_type == 'app_admin':
            return queryset.filter(is_active=True)
        elif user.user_type == 'society_admin':
            return queryset.filter(
                category__society__admins__user=user,
                is_active=True
            )
        
        return Service.objects.none()
    
    @transaction.atomic
    def perform_update(self, serializer):
        """Update service with permission check"""
        if self.request.user.user_type != 'app_admin':
            raise permissions.PermissionDenied("Only App Admin can update services")
        
        serializer.save()
    
    @transaction.atomic
    def perform_destroy(self, instance):
        """Soft delete service"""
        if self.request.user.user_type != 'app_admin':
            raise permissions.PermissionDenied("Only App Admin can delete services")
        
        # Soft delete
        instance.is_active = False
        instance.save()
    
    def destroy(self, request, *args, **kwargs):
        """Override destroy to provide custom response"""
        instance = self.get_object()
        self.perform_destroy(instance)
        return Response(
            {'message': 'Service deleted successfully'},
            status=status.HTTP_200_OK
        )

# assign service to society

class SocietyServiceListView(generics.ListAPIView):
    """
    Get all services assigned to a specific society
    
    GET /api/societies/{society_id}/services/
    """
    serializer_class = SocietyServiceSerializer
    permission_classes = [IsAppAdminOrSocietyAdmin]
    
    def get_queryset(self):
        """Get services for specific society"""
        society_id = self.kwargs.get('society_id')
        user = self.request.user
        
        # Verify society exists
        society = get_object_or_404(Society, id=society_id)
        
        # Permission check for society admin
        if user.user_type == 'society_admin':
            if not hasattr(user, 'society_admin') or user.society_admin.society != society:
                raise PermissionDenied("You can only view services for your own society")
        
        # Get society services
        queryset = SocietyService.objects.filter(
            society=society
        ).select_related('service', 'service__category', 'created_by')
        
        # Filter by active status if requested
        is_active = self.request.query_params.get('is_active')
        if is_active is not None:
            is_active = is_active.lower() == 'true'
            queryset = queryset.filter(is_active=is_active)
        
        return queryset
    
    def list(self, request, *args, **kwargs):
        """Custom response format"""
        queryset = self.get_queryset()
        serializer = self.get_serializer(queryset, many=True)
        
        return Response({
            'message': 'Society services retrieved successfully',
            'count': queryset.count(),
            'data': serializer.data
        })

class SocietyServiceAssignView(generics.CreateAPIView):
    """
    Assign a service to a society
    
    POST /api/societies/{society_id}/services/assign/
    Body: {
        "service_id": 1,
        "is_active": true
    }
    """
    serializer_class = SocietyServiceSerializer
    permission_classes = [IsAppAdminOrSocietyAdmin]
    
    @transaction.atomic
    def create(self, request, *args, **kwargs):
        society_id = self.kwargs.get('society_id')
        service_id = self.kwargs.get('service_id')
        is_active = request.data.get('is_active', True)
        
        # Validate inputs
        if not is_active in [True, False, 'true', 'false', 'True', 'False']: 
            return Response(
                {'error': 'is_active must be true/false to assign a service'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Get objects
        society = get_object_or_404(Society, id=society_id)
        service = get_object_or_404(Service, id=service_id)
        
        # Permission check for society admin
        user = request.user
        if user.user_type == 'society_admin':
            if not hasattr(user, 'society_admin') or user.society_admin.society != society:
                raise PermissionDenied("You can only assign services to your own society")
        
        # Check if service is active
        if not service.is_active:
            return Response(
                {'error': 'Cannot assign an inactive service'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Check if already assigned
        existing = SocietyService.objects.filter(
            society=society,
            service=service
        ).first()
        
        if existing:
            # If already exists, just update the is_active status
            if existing.is_active == is_active:
                return Response(
                    {
                        'message': f'Service is already {"enabled" if is_active else "disabled"} for this society',
                        'data': SocietyServiceSerializer(existing).data
                    },
                    status=status.HTTP_200_OK
                )
            else:
                existing.is_active = is_active
                existing.save()
                return Response(
                    {
                        'message': f'Service {"enabled" if is_active else "disabled"} successfully',
                        'data': SocietyServiceSerializer(existing).data
                    },
                    status=status.HTTP_200_OK
                )
        
        # Create new assignment
        society_service = SocietyService.objects.create(
            society=society,
            service=service,
            is_active=is_active,
            created_by=user
        )
        
        return Response(
            {
                'message': 'Service assigned to society successfully',
                'data': SocietyServiceSerializer(society_service).data
            },
            status=status.HTTP_201_CREATED
        )

# Venodr api's

class VendorListCreateView(generics.ListCreateAPIView):
    """
    List all vendors and create new vendor
    
    GET: List all vendors (filtered by user permissions)
    POST: Create new vendor (App Admin only)
    
    Query Parameters:
    - status: Filter by status (pending, approved, suspended, rejected)
    - city: Filter by city
    - state: Filter by state
    - search: Search by name, email, or contact name
    - is_active: Filter by active status (true/false)
    - min_rating: Filter by minimum average rating
    """
    serializer_class = VendorSerializer
    permission_classes = [IsAppAdmin]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['city', 'state', 'is_active']
    search_fields = ['user__username', 'user__email', 'primary_contact_name', 'primary_contact_phone']  
    ordering_fields = ['created_at', 'user__username', 'average_rating', 'years_of_experience']  
    ordering = ['-created_at']
     
     

    serializer_class = VendorSerializer
    permission_classes = [IsAppAdmin]

    def perform_create(self, serializer):
     serializer.save(created_by=self.request.user)
    
    def get_queryset(self):
        """Filter vendors based on user type"""
        user = self.request.user
        queryset = Vendor.objects.select_related('user', 'created_by')
        
        if user.user_type == 'app_admin':
            # App admin can see all vendors
            queryset = queryset.all()
        else:
            return Vendor.objects.none()
        
        # Additional filters
        min_rating = self.request.query_params.get('min_rating')
        if min_rating:
            try:
                queryset = queryset.filter(average_rating__gte=float(min_rating))
            except ValueError:
                pass
        
        return queryset
    
    @transaction.atomic
    def perform_create(self, serializer):
        """Create vendor with permission check"""
        if self.request.user.user_type != 'app_admin':
            raise PermissionDenied("Only App Admin can create vendors")
        
        serializer.save(created_by=self.request.user)
    
    def create(self, request, *args, **kwargs):
        """Override create to provide better response"""
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        
        return Response(
            {
                'message': 'Vendor created successfully',
                'data': serializer.data
            },
            status=status.HTTP_201_CREATED
        )

class VendorDetailView(generics.RetrieveAPIView):
    """
    Retrieve vendor details
    
    GET: Get vendor details by ID
    """
    serializer_class = VendorSerializer
    permission_classes = [IsAppAdmin]
    lookup_field = 'pk'
    
    def get_queryset(self):
        """Filter vendors based on user type"""
        user = self.request.user
        queryset = Vendor.objects.select_related('user', 'created_by')
        
        if user.user_type == 'app_admin':
            return queryset.all()
        elif user.user_type == 'society_admin':
            return queryset.filter(status='approved', is_active=True)
        
        return Vendor.objects.none()

class VendorUpdateView(generics.UpdateAPIView):
    """
    Update vendor details
    
    PUT: Full update - requires all fields
    PATCH: Partial update - only update provided fields
    
    Only App Admin can update vendors
    """
    serializer_class = VendorSerializer
    permission_classes = [IsAppAdmin]
    lookup_field = 'pk'
    
    def get_queryset(self):
        """Only app admin can update"""
        if self.request.user.user_type == 'app_admin':
            return Vendor.objects.all()
        return Vendor.objects.none()
    
    @transaction.atomic
    def perform_update(self, serializer):
        """Update vendor with permission check"""
        if self.request.user.user_type != 'app_admin':
            raise PermissionDenied("Only App Admin can update vendors")
        
        serializer.save()
    
    def update(self, request, *args, **kwargs):
        """Handle PUT request - full update"""
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        
        return Response(
            {
                'message': 'Vendor updated successfully',
                'data': serializer.data
            },
            status=status.HTTP_200_OK
        )
    
    def partial_update(self, request, *args, **kwargs):
        """Handle PATCH request - partial update"""
        kwargs['partial'] = True
        return self.update(request, *args, **kwargs)

class VendorDeactivateView(generics.GenericAPIView):
    """
    Deactivate vendor
    
    PATCH: Soft delete vendor (sets is_active=False)
    
    Only App Admin can deactivate vendors
    """
    serializer_class = VendorSerializer
    permission_classes = [IsAppAdmin]
    lookup_field = 'pk'
    
    def get_queryset(self):
        """Only app admin can deactivate"""
        if self.request.user.user_type == 'app_admin':
            return Vendor.objects.all()
        return Vendor.objects.none()
    
    @transaction.atomic
    def patch(self, request, *args, **kwargs):
        """Handle PATCH request for deactivation"""
        if self.request.user.user_type != 'app_admin':
            raise PermissionDenied("Only App Admin can deactivate vendors")
        
        instance = self.get_object()
        
        if not instance.is_active:
            return Response(
                {
                    'message': f'Vendor "{instance.name}" is already deactivated'
                },
                status=status.HTTP_400_BAD_REQUEST
            )
        
        vendor_name = instance.name
        
        # Deactivate vendor
        instance.is_active = False
        instance.save()
        
        return Response(
            {
                'message': f'Vendor "{vendor_name}" deactivated successfully',
                'data': self.get_serializer(instance).data
            },
            status=status.HTTP_200_OK
        )

class VendorActivateView(generics.GenericAPIView):
    """
    Activate vendor
    
    PATCH: Activate vendor (sets is_active=True)
    
    Only App Admin can activate vendors
    """
    serializer_class = VendorSerializer
    permission_classes = [IsAppAdmin]
    lookup_field = 'pk'
    
    def get_queryset(self):
        """Only app admin can activate"""
        if self.request.user.user_type == 'app_admin':
            return Vendor.objects.all()
        return Vendor.objects.none()
    
    @transaction.atomic
    def patch(self, request, *args, **kwargs):
        """Handle PATCH request for activation"""
        if self.request.user.user_type != 'app_admin':
            raise PermissionDenied("Only App Admin can activate vendors")
        
        instance = self.get_object()
        
        if instance.is_active:
            return Response(
                {
                    'message': f'Vendor "{instance.name}" is already active'
                },
                status=status.HTTP_400_BAD_REQUEST
            )
        
        vendor_name = instance.name
        
        # Activate vendor
        instance.is_active = True
        instance.save()
        
        return Response(
            {
                'message': f'Vendor "{vendor_name}" activated successfully',
                'data': self.get_serializer(instance).data
            },
            status=status.HTTP_200_OK
        )

class VendorDeleteView(generics.DestroyAPIView):
    """
    Permanently delete vendor from database
    
    DELETE: Hard delete vendor (removes from database)
    
    Only App Admin can delete vendors
    WARNING: This action cannot be undone!
    """
    serializer_class = VendorSerializer
    permission_classes = [IsAppAdmin]
    lookup_field = 'pk'
    
    def get_queryset(self):
        """Only app admin can delete"""
        if self.request.user.user_type == 'app_admin':
            return Vendor.objects.all()
        return Vendor.objects.none()
    
    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        """Handle DELETE request for permanent deletion"""
        if self.request.user.user_type != 'app_admin':
            raise PermissionDenied("Only App Admin can delete vendors")
        
        instance = self.get_object()
        vendor_name = instance.name
        vendor_id = instance.id
        
        # Hard delete - permanently remove from database
        instance.delete()
        
        return Response(
            {
                'message': f'Vendor "{vendor_name}" (ID: {vendor_id}) deleted permanently from database',
                'deleted_vendor_id': vendor_id
            },
            status=status.HTTP_200_OK
        )

class VendorStatusUpdateView(generics.UpdateAPIView):
    """
    Update vendor approval status
    
    PATCH /api/vendors/{id}/status/
    Body: {
        "status": "approved" | "rejected" | "suspended" | "pending"
    }
    
    Only App Admin can change status
    """
    serializer_class = VendorSerializer
    permission_classes = [IsAppAdmin]
    lookup_field = 'pk'
    
    def get_queryset(self):
        return Vendor.objects.all()
    
    @transaction.atomic
    def partial_update(self, request, *args, **kwargs):
        """Update only the status field"""
        if self.request.user.user_type != 'app_admin':
            raise PermissionDenied("Only App Admin can change vendor status")
        
        instance = self.get_object()
        new_status = request.data.get('status')
        
        if not new_status:
            return Response(
                {'error': 'Status field is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        valid_statuses = dict(Vendor.STATUS_CHOICES).keys()
        if new_status not in valid_statuses:
            return Response(
                {'error': f'Invalid status. Must be one of: {", ".join(valid_statuses)}'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        old_status = instance.status
        instance.status = new_status
        instance.save()
        
        return Response(
            {
                'message': f'Vendor status changed from {old_status} to {new_status}',
                'data': self.get_serializer(instance).data
            },
            status=status.HTTP_200_OK
        )

class VendorServiceListView(generics.ListAPIView):
    """
    Get all services assigned to a specific vendor
    
    GET /api/vendors/{vendor_id}/services/
    """
    serializer_class = VendorServiceSerializer
    permission_classes = [IsAppAdminOrSocietyAdmin]
    
    def get_queryset(self):
        """Get services for specific vendor"""
        vendor_id = self.kwargs.get('vendor_id')
        
        # Verify vendor exists
        vendor = get_object_or_404(Vendor, id=vendor_id)
        
        # Get vendor services
        queryset = VendorService.objects.filter(
            vendor=vendor
        ).select_related('service', 'service__category')
        
        # Filter by available status if requested
        is_available = self.request.query_params.get('is_available')
        if is_available is not None:
            is_available = is_available.lower() == 'true'
            queryset = queryset.filter(is_available=is_available)
        
        return queryset
    
    def list(self, request, *args, **kwargs):
        """Custom response format"""
        queryset = self.get_queryset()
        serializer = self.get_serializer(queryset, many=True)
        
        return Response({
            'message': 'Vendor services retrieved successfully',
            'count': queryset.count(),
            'data': serializer.data
        })

class VendorServiceAssignView(generics.CreateAPIView):
    """
    Assign a service to a vendor
    
    POST /api/vendors/{vendor_id}/services/assign/
    Body: {
        "service_id": 1,
        "is_available": true,
    }
    """
    serializer_class = VendorServiceSerializer
    permission_classes = [IsAppAdminOrSocietyAdmin]
    
    @transaction.atomic
    def create(self, request, *args, **kwargs):
        vendor_id = self.kwargs.get('vendor_id')
        service_id = request.data.get('service_id')
        is_available = request.data.get('is_available', True)
        
        # Validate inputs
        if not service_id:
            return Response(
                {'error': 'service_id is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Get objects
        vendor = get_object_or_404(Vendor, id=vendor_id)
        service = get_object_or_404(Service, id=service_id)
        
        # Check if service is active
        if not service.is_active:
            return Response(
                {'error': 'Cannot assign an inactive service'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Check if already assigned
        existing = VendorService.objects.filter(
            vendor=vendor,
            service=service
        ).first()
        
        if existing:
            # Update existing assignment
            existing.is_available = is_available
            existing.save()
            
            return Response(
                {
                    'message': f'Service {"enabled" if is_available else "disabled"} successfully',
                    'data': VendorServiceSerializer(existing).data
                },
                status=status.HTTP_200_OK
            )
        
        # Create new assignment
        vendor_service = VendorService.objects.create(
            vendor=vendor,
            service=service,
            is_available=is_available,
        )
        
        return Response(
            {
                'message': 'Service assigned to vendor successfully',
                'data': VendorServiceSerializer(vendor_service).data
            },
            status=status.HTTP_201_CREATED
        )


class VendorServiceRemoveView(generics.DestroyAPIView):
    """
    Remove service from vendor
    
    DELETE /api/vendors/{vendor_id}/services/{service_id}/
    """
    permission_classes = [IsAppAdminOrSocietyAdmin]
    
    @transaction.atomic
    def delete(self, request, *args, **kwargs):
        vendor_id = self.kwargs.get('vendor_id')
        service_id = self.kwargs.get('service_id')
        
        # Get and delete vendor service
        vendor_service = get_object_or_404(
            VendorService,
            vendor_id=vendor_id,
            service_id=service_id
        )
        
        service_name = vendor_service.service.name
        vendor_service.delete()
        
        return Response({
            'message': f'Service "{service_name}" removed from vendor successfully'
        }, status=status.HTTP_200_OK)

# =======================================
# SOCIETY-ADMIN's API's
# =======================================

class ResidentCreateView(generics.CreateAPIView):
    """
    Create a new resident
    - app_admin: Can create residents for any society (must specify society in request)
    - society_admin: Can ONLY create residents for their own society (society auto-assigned)
    
    Validations:
    - Username must be unique
    - Email must be unique
    - Phone number must be unique (if provided)
    - Flat must not be already occupied in the society
    - Society must be active
    - Society admin can only create for their society
    """
    queryset = Resident.objects.all()
    serializer_class = ResidentCreateSerializer
    permission_classes = [IsAppAdminOrSocietyAdmin]

    def get_serializer_context(self):
        """Pass request to serializer for validation"""
        context = super().get_serializer_context()
        context['request'] = self.request
        return context

    def create(self, request, *args, **kwargs):
        """Override create to handle society assignment"""
        user = request.user
        data = request.data.copy()
        
        # For society_admin, automatically assign their society
        if hasattr(user, 'society_admin'):
            # Auto-assign society for society admin
            data['society'] = user.society_admin.society.id
        elif hasattr(user, 'app_admin'):
            # app_admin must specify society in request
            if not data.get('society'):
                return Response({
                    'success': False,
                    'message': 'Society ID is required',
                    'error': {'society': ['This field is required for app admin.']}
                }, status=status.HTTP_400_BAD_REQUEST)
        else:
            # Residents cannot create residents
            return Response({
                'success': False,
                'message': 'You do not have permission to create residents',
                'error': {'detail': 'Only admins can create residents.'}
            }, status=status.HTTP_403_FORBIDDEN)
        
        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        
        headers = self.get_success_headers(serializer.data)
        return Response({
            'success': True,
            'message': 'Resident created successfully',
            'data': serializer.data
        }, status=status.HTTP_201_CREATED, headers=headers)

    def perform_create(self, serializer):
        """Save the resident"""
        serializer.save()

class ResidentListView(generics.ListAPIView):
    """
    Get list of residents
    - app_admin can see all residents
    - society_admin can see only their society residents
    """
    serializer_class = ResidentListSerializer
    permission_classes = [IsAppAdminOrSocietyAdmin]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['society', 'is_owner', 'tower', 'floor']
    search_fields = ['user__username', 'user__email', 'flat_number', 'user__first_name', 'user__last_name']
    ordering_fields = ['created_at', 'flat_number', 'move_in_date']
    ordering = ['-created_at']

    def get_queryset(self):
        user = self.request.user
        print("usertype", user.user_type)
        
        # app_admin can see all residents
        if hasattr(user, 'user_type') and user.user_type == 'app_admin':
            return Resident.objects.select_related('user', 'society').all()
        
        # society_admin can see their society residents
        elif hasattr(user, 'user_type') and user.user_type == 'society_admin':
          return Resident.objects.select_related('user', 'society').filter(
            society=user.society_admin.society
)       
        return Resident.objects.none()
    
    def get(self, request, *args, **kwargs):
        """
        Return JSON for API requests or render HTML for browser view.
        """
        # If it's an API call (e.g. fetch, axios, Postman)
        if request.headers.get('X-Requested-With') == 'XMLHttpRequest' or request.accepts('application/json'):
            queryset = self.filter_queryset(self.get_queryset())
            serializer = self.get_serializer(queryset, many=True)
            return Response({
                "success": True,
                "message": "Residents retrieved successfully",
                "error": None,
                "data": serializer.data,
                "status_code": 200
            }, status=status.HTTP_200_OK)
        
        return render(request, 'resident_view.html')
    

class ResidentDetailView(generics.RetrieveAPIView):
    """
    Get detailed information of a specific resident
    - app_admin can see any resident
    - society_admin can see residents from their society
    - residents can see residents from their society
    """
    serializer_class = ResidentListSerializer
    permission_classes = [IsAppAdminOrSocietyAdmin]
    lookup_field = 'pk'

    def get_queryset(self):
        user = self.request.user
        
        # app_admin can see all residents
        if hasattr(user, 'user_type') and user.user_type == 'app_admin':
            return Resident.objects.select_related('user', 'society').all()
        
        # society_admin can see their society residents
        elif hasattr(user, 'society_admin'):
            society = user.society_admin.society
            return Resident.objects.select_related('user', 'society').filter(
                society=society
            )
        
        # residents can see residents from their society
        elif hasattr(user, 'resident'):
            return Resident.objects.select_related('user', 'society').filter(
                society=user.resident.society
            )
        
        return Resident.objects.none()

class ResidentUpdateView(generics.UpdateAPIView):
    """
    Update resident information
    - Only app_admin and society_admin can update residents
    - Society_admin can only update residents in their society
    - Supports partial updates (PATCH) - only send fields you want to update
    - Supports full updates (PUT) - requires all fields
    - Can't update username
    """
    queryset = Resident.objects.all()
    serializer_class = ResidentUpdateSerializer
    permission_classes = [IsAppAdminOrSocietyAdmin]
    lookup_field = 'pk'
    
    def get_serializer(self, *args, **kwargs):
        kwargs['partial'] = True  
        return super().get_serializer(*args, **kwargs)

    def get_queryset(self):
        user = self.request.user
        
        # app_admin can update any resident
        if user.user_type == 'app_admin':
            return Resident.objects.all()
        
        # society_admin can only update residents in their society
        elif user.user_type == 'society_admin':
            try:
                return Resident.objects.filter(society=user.society_admin.society)
            except AttributeError:
                # If society_admin relationship doesn't exist
                return Resident.objects.none()
        
        return Resident.objects.none()


class ResidentDeleteView(generics.DestroyAPIView):
    """
    Delete a resident
    Only app_admin and society_admin can delete residents
    society_admin can only delete residents in their society
    Deletes both the Resident and associated User
    """
    queryset = Resident.objects.all()
    permission_classes = [IsAppAdminOrSocietyAdmin]
    lookup_field = 'pk'

    def get_queryset(self):
        user = self.request.user
        
        # app_admin can delete any resident
        if hasattr(user, 'user_type') and user.user_type == 'app_admin':
            return Resident.objects.all()
        
        # society_admin can only delete residents in their society
        elif hasattr(user, 'society_admin'):
            return Resident.objects.filter(society=user.society_admin.society)
        
        return Resident.objects.none()

    def perform_destroy(self, instance):
        # Delete the associated user as well
        user = instance.user
        instance.delete()
        user.delete()
    
    def delete(self, request, *args, **kwargs):
        instance = self.get_object()
        self.perform_destroy(instance)
        return Response(
            {"detail": "Resident deleted successfully."},
            status=status.HTTP_200_OK
        )

class ComplaintCategoryListCreateView(generics.ListCreateAPIView):
    """
    GET: List all complaint categories for society admin's society
    POST: Create a new complaint category (Society Admin only)
    """
    permission_classes = [IsAuthenticated]
    
    def get(self, request, *args, **kwargs):
        """List all complaint categories"""
        user = request.user
        
        try:
            # Get society based on user type
            if user.user_type == 'society_admin':
                society_admin = SocietyAdmin.objects.get(user=user)
                categories = ComplaintCategory.objects.filter(
                    society=society_admin.society
                ).annotate(
                    complaints_count=Count('complaints')
                ).order_by('name')
            elif user.user_type == 'resident':
                resident = Resident.objects.get(user=user)
                categories = ComplaintCategory.objects.filter(
                    society=resident.society,
                    is_active=True
                ).annotate(
                    complaints_count=Count('complaints')
                ).order_by('name')
                print("categories", categories)
            else:
                return Response({
                    'success': False,
                    'message': 'Only society admin and residents can access complaint categories',
                    'error': {
                        'code': 'PERMISSION_DENIED',
                        'details': 'Invalid user type'
                    },
                    'data': None,
                    'status_code': 403
                }, status=status.HTTP_403_FORBIDDEN)
            
            categories_data = []
            for category in categories:
                categories_data.append({
                    'id': category.id,
                    'name': category.name,
                    'is_active': category.is_active,
                    'complaints_count': category.complaints_count,
                    'created_at': category.created_at.isoformat(),
                    'updated_at': category.updated_at.isoformat()
                })
            
            return Response({
                'success': True,
                'message': f'Retrieved {len(categories_data)} complaint categor{"y" if len(categories_data) == 1 else "ies"}',
                'error': None,
                'data': {
                    'total_categories': len(categories_data),
                    'categories': categories_data
                },
                'status_code': 200
            }, status=status.HTTP_200_OK)
        
        except SocietyAdmin.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Society admin profile not found',
                'error': {
                    'code': 'SOCIETY_ADMIN_NOT_FOUND',
                    'details': 'No society admin profile associated with this user'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Resident.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Resident profile not found',
                'error': {
                    'code': 'RESIDENT_NOT_FOUND',
                    'details': 'No resident profile associated with this user'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to retrieve complaint categories',
                'error': {
                    'code': 'RETRIEVAL_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    def post(self, request, *args, **kwargs):
        """Create a new complaint category (Society Admin only)"""
        user = request.user
        data = request.data
        
        # Only society admin can create categories
        if user.user_type != 'society_admin':
            return Response({
                'success': False,
                'message': 'Only society admin can create complaint categories',
                'error': {
                    'code': 'PERMISSION_DENIED',
                    'details': 'Only society admin can create complaint categories'
                },
                'data': None,
                'status_code': 403
            }, status=status.HTTP_403_FORBIDDEN)
        
        # Validate required fields
        name = data.get('name', '').strip()
        if not name:
            return Response({
                'success': False,
                'message': 'Category name is required',
                'error': {
                    'code': 'MISSING_REQUIRED_FIELD',
                    'details': 'name field is required'
                },
                'data': None,
                'status_code': 400
            }, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            society_admin = SocietyAdmin.objects.get(user=user)
            
            # Check if category already exists
            if ComplaintCategory.objects.filter(
                society=society_admin.society,
                name__iexact=name
            ).exists():
                return Response({
                    'success': False,
                    'message': 'Complaint category already exists',
                    'error': {
                        'code': 'DUPLICATE_CATEGORY',
                        'details': f'A complaint category with name "{name}" already exists in your society'
                    },
                    'data': None,
                    'status_code': 400
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # Create category
            category = ComplaintCategory.objects.create(
                name=name,
                society=society_admin.society,
                is_active=data.get('is_active', True),
                created_by=user
            )
            
            return Response({
                'success': True,
                'message': 'Complaint category created successfully',
                'error': None,
                'data': {
                    'category': {
                        'id': category.id,
                        'name': category.name,
                        'is_active': category.is_active,
                        'society_id': category.society.id,
                        'society_name': category.society.name,
                        'created_at': category.created_at.isoformat(),
                        'updated_at': category.updated_at.isoformat()
                    }
                },
                'status_code': 201
            }, status=status.HTTP_201_CREATED)
        
        except SocietyAdmin.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Society admin profile not found',
                'error': {
                    'code': 'SOCIETY_ADMIN_NOT_FOUND',
                    'details': 'No society admin profile associated with this user'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to create complaint category',
                'error': {
                    'code': 'CREATION_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class ComplaintCategoryDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET: Retrieve a complaint category
    PATCH/PUT: Update a complaint category (Society Admin only)
    DELETE: Delete a complaint category (Society Admin only)
    """
    permission_classes = [IsAuthenticated]
    
    def get(self, request, *args, **kwargs):
        """Retrieve a complaint category"""
        user = request.user
        category_id = kwargs.get('pk')
        
        try:
            if user.user_type == 'society_admin':
                society_admin = SocietyAdmin.objects.get(user=user)
                category = ComplaintCategory.objects.get(
                    id=category_id,
                    society=society_admin.society
                )
            elif user.user_type == 'resident':
                resident = Resident.objects.get(user=user)
                category = ComplaintCategory.objects.get(
                    id=category_id,
                    society=resident.society
                )
            else:
                return Response({
                    'success': False,
                    'message': 'Permission denied',
                    'error': {
                        'code': 'PERMISSION_DENIED',
                        'details': 'Invalid user type'
                    },
                    'data': None,
                    'status_code': 403
                }, status=status.HTTP_403_FORBIDDEN)
            
            return Response({
                'success': True,
                'message': 'Complaint category retrieved successfully',
                'error': None,
                'data': {
                    'category': {
                        'id': category.id,
                        'name': category.name,
                        'is_active': category.is_active,
                        'society_id': category.society.id,
                        'society_name': category.society.name,
                        'created_at': category.created_at.isoformat(),
                        'updated_at': category.updated_at.isoformat()
                    }
                },
                'status_code': 200
            }, status=status.HTTP_200_OK)
        
        except ComplaintCategory.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Complaint category not found',
                'error': {
                    'code': 'CATEGORY_NOT_FOUND',
                    'details': 'The specified complaint category does not exist'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to retrieve complaint category',
                'error': {
                    'code': 'RETRIEVAL_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    def patch(self, request, *args, **kwargs):
        """Update complaint category (Society Admin only)"""
        return self.update_category(request, partial=True, **kwargs)
    
    def put(self, request, *args, **kwargs):
        """Update complaint category (Society Admin only)"""
        return self.update_category(request, partial=False, **kwargs)
    
    def update_category(self, request, partial=False, **kwargs):
        user = request.user
        category_id = kwargs.get('pk')
        data = request.data
        
        # Only society admin can update
        if user.user_type != 'society_admin':
            return Response({
                'success': False,
                'message': 'Only society admin can update complaint categories',
                'error': {
                    'code': 'PERMISSION_DENIED',
                    'details': 'Only society admin can update complaint categories'
                },
                'data': None,
                'status_code': 403
            }, status=status.HTTP_403_FORBIDDEN)
        
        try:
            society_admin = SocietyAdmin.objects.get(user=user)
            category = ComplaintCategory.objects.get(
                id=category_id,
                society=society_admin.society
            )
            
            # Update fields
            if 'name' in data:
                new_name = data['name'].strip()
                if not new_name:
                    return Response({
                        'success': False,
                        'message': 'Category name cannot be empty',
                        'error': {
                            'code': 'INVALID_NAME',
                            'details': 'Category name cannot be empty'
                        },
                        'data': None,
                        'status_code': 400
                    }, status=status.HTTP_400_BAD_REQUEST)
                
                # Check for duplicate name
                if ComplaintCategory.objects.filter(
                    society=society_admin.society,
                    name__iexact=new_name
                ).exclude(id=category_id).exists():
                    return Response({
                        'success': False,
                        'message': 'Complaint category name already exists',
                        'error': {
                            'code': 'DUPLICATE_CATEGORY',
                            'details': f'A complaint category with name "{new_name}" already exists'
                        },
                        'data': None,
                        'status_code': 400
                    }, status=status.HTTP_400_BAD_REQUEST)
                
                category.name = new_name
            
            if 'is_active' in data:
                category.is_active = data['is_active']
            
            category.save()
            
            return Response({
                'success': True,
                'message': 'Complaint category updated successfully',
                'error': None,
                'data': {
                    'category': {
                        'id': category.id,
                        'name': category.name,
                        'is_active': category.is_active,
                        'society_id': category.society.id,
                        'society_name': category.society.name,
                        'created_at': category.created_at.isoformat(),
                        'updated_at': category.updated_at.isoformat()
                    }
                },
                'status_code': 200
            }, status=status.HTTP_200_OK)
        
        except ComplaintCategory.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Complaint category not found',
                'error': {
                    'code': 'CATEGORY_NOT_FOUND',
                    'details': 'The specified complaint category does not exist'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to update complaint category',
                'error': {
                    'code': 'UPDATE_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    def delete(self, request, *args, **kwargs):
        """Delete complaint category (Society Admin only)"""
        user = request.user
        category_id = kwargs.get('pk')
        
        # Only society admin can delete
        if user.user_type != 'society_admin':
            return Response({
                'success': False,
                'message': 'Only society admin can delete complaint categories',
                'error': {
                    'code': 'PERMISSION_DENIED',
                    'details': 'Only society admin can delete complaint categories'
                },
                'data': None,
                'status_code': 403
            }, status=status.HTTP_403_FORBIDDEN)
        
        try:
            society_admin = SocietyAdmin.objects.get(user=user)
            category = ComplaintCategory.objects.get(
                id=category_id,
                society=society_admin.society
            )
            
            # Check if category has complaints
            complaints_count = category.complaints.count()
            if complaints_count > 0:
                return Response({
                    'success': False,
                    'message': 'Cannot delete category with existing complaints',
                    'error': {
                        'code': 'CATEGORY_IN_USE',
                        'details': f'This category has {complaints_count} complaint(s). Cannot delete.'
                    },
                    'data': {
                        'complaints_count': complaints_count
                    },
                    'status_code': 400
                }, status=status.HTTP_400_BAD_REQUEST)
            
            category_name = category.name
            category.delete()
            
            return Response({
                'success': True,
                'message': 'Complaint category deleted successfully',
                'error': None,
                'data': {
                    'deleted_category': {
                        'id': category_id,
                        'name': category_name
                    }
                },
                'status_code': 200
            }, status=status.HTTP_200_OK)
        
        except ComplaintCategory.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Complaint category not found',
                'error': {
                    'code': 'CATEGORY_NOT_FOUND',
                    'details': 'The specified complaint category does not exist'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to delete complaint category',
                'error': {
                    'code': 'DELETE_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
class ComplaintApproveRejectView(generics.GenericAPIView):
    """
    POST: Approve or reject a complaint (Society Admin only)
    """
    permission_classes = [IsAuthenticated]
    
    def post(self, request, *args, **kwargs):
        """Approve or reject complaint"""
        user = request.user
        complaint_id = kwargs.get('pk')
        data = request.data
        
        # Only society admin can approve/reject
        if user.user_type != 'society_admin':
            return Response({
                'success': False,
                'message': 'Only society admin can approve/reject complaints',
                'error': {
                    'code': 'PERMISSION_DENIED',
                    'details': 'Only society admin can approve or reject complaints'
                },
                'data': None,
                'status_code': 403
            }, status=status.HTTP_403_FORBIDDEN)
        
        # Validate action
        action = data.get('action', '').lower()
        if action not in ['resolve', 'reject']:
            return Response({
                'success': False,
                'message': 'Invalid action',
                'error': {
                    'code': 'INVALID_ACTION',
                    'details': 'Action must be "resolve" or "reject"'
                },
                'data': None,
                'status_code': 400
            }, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            society_admin = SocietyAdmin.objects.get(user=user)
            complaint = Complaint.objects.get(
                id=complaint_id,
                society=society_admin.society
            )
            
            # Check if already reviewed
            if complaint.status != 'pending':
                return Response({
                    'success': False,
                    'message': 'Complaint already reviewed',
                    'error': {
                        'code': 'ALREADY_REVIEWED',
                        'details': f'Complaint is already {complaint.status}'
                    },
                    'data': None,
                    'status_code': 400
                }, status=status.HTTP_400_BAD_REQUEST)
            
            with transaction.atomic():
                # Update complaint status
                complaint.status = 'resolved' if action == 'resolve' else 'rejected'
                complaint.reviewed_by = user
                complaint.reviewed_at = timezone.now()
                complaint.review_notes = data.get('review_notes', '')
                complaint.save()
                
                # Log status change
                ComplaintStatusLog.objects.create(
                    complaint=complaint,
                    old_status='pending',
                    new_status=complaint.status,
                    changed_by=user,
                    notes=data.get('review_notes', '')
                )
            
            return Response({
                'success': True,
                'message': f'Complaint {action}ed successfully',
                'error': None,
                'data': {
                    'complaint': {
                        'id': complaint.id,
                        'complaint_number': complaint.complaint_number,
                        'status': complaint.status,
                        'reviewed_at': complaint.reviewed_at.isoformat(),
                        'review_notes': complaint.review_notes
                    }
                },
                'status_code': 200
            }, status=status.HTTP_200_OK)
        
        except Complaint.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Complaint not found',
                'error': {
                    'code': 'COMPLAINT_NOT_FOUND',
                    'details': 'The specified complaint does not exist'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to process complaint review',
                'error': {
                    'code': 'REVIEW_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# =============================================================================
# RESIDENT API's
# =============================================================================

def fetch_available_time_slots(service_id, date_str):
    """
    Core logic for fetching available time slots for a given service and date.
    """

    if not service_id or not date_str:
        return Response({'error': 'service_id and date are required'}, status=status.HTTP_400_BAD_REQUEST)
    
    # Validate service and date
    try:
        service = Service.objects.get(id=service_id, is_active=True)
        booking_date = datetime.strptime(date_str, '%Y-%m-%d').date()
    except Service.DoesNotExist:
        return Response({'error': 'Service not found'}, status=status.HTTP_404_NOT_FOUND)
    except ValueError:
        return Response({'error': 'Invalid date format. Use YYYY-MM-DD'}, status=status.HTTP_400_BAD_REQUEST)
    
    # Check past date
    if booking_date < timezone.now().date():
        return Response({'error': 'Cannot book for past dates'}, status=status.HTTP_400_BAD_REQUEST)
    
    # Get configuration
    config = get_active_time_config()
    if not config:
        return Response({'error': 'Time slot configuration not set'}, status=status.HTTP_400_BAD_REQUEST)
    
    # Check max advance booking
    max_date = timezone.now().date() + timedelta(days=config.max_advance_booking_days)
    if booking_date > max_date:
        return Response({'error': f'Cannot book more than {config.max_advance_booking_days} days in advance'},
                        status=status.HTTP_400_BAD_REQUEST)
    
    # Check working day
    day_name = booking_date.strftime('%A')
    working_days = [d.strip() for d in config.working_days.split(',')]
    if day_name not in working_days:
        return Response({'error': f'{day_name} is not a working day', 'working_days': working_days},
                        status=status.HTTP_400_BAD_REQUEST)
    
    # Generate all possible slots
    all_slots = generate_time_slots(config)
    slots_with_availability = []
    
    for slot_time in all_slots:
        # Convert to timezone-aware datetime
        slot_datetime = datetime.combine(booking_date, slot_time)
        if timezone.is_naive(slot_datetime):
            slot_datetime = timezone.make_aware(slot_datetime)
        min_advance = timezone.now() + timedelta(hours=config.min_advance_booking_hours)
        
        if slot_datetime < min_advance:
            slots_with_availability.append({
                'time': slot_time.strftime('%H:%M'),
                'time_12hr': slot_time.strftime('%I:%M %p'),
                'available': False,
                'available_vendors_count': 0,
                'reason': 'Too soon to book'
            })
            continue
        
        # Available vendors
        available_vendors = get_available_vendors_for_slot(service, booking_date, slot_time)
        slots_with_availability.append({
            'time': slot_time.strftime('%H:%M'),
            'time_12hr': slot_time.strftime('%I:%M %p'),
            'available': len(available_vendors) > 0,
            'available_vendors_count': len(available_vendors),
            'reason': 'Available' if available_vendors else 'No vendors available'
        })
    
    return Response({
        'date': date_str,
        'day': day_name,
        'service': {
            'id': service.id,
            'name': service.name,
            'category': service.category.name
        },
        'slots': slots_with_availability,
        'config': {
            'slot_duration_minutes': config.slot_duration_minutes,
            'buffer_time_minutes': config.buffer_time_minutes
        }
    })

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_available_time_slots(request):
    """
    Get available time slots for a service on specific dates
    
    GET /api/resident/available-slots/?service_id=1&date=2025-01-20
    
    Query Params:
    - service_id (required): Service ID
    - date (required): Date in YYYY-MM-DD format
    
    Response: List of time slots with availability status
    """
    service_id = request.query_params.get('service_id')
    date_str = request.query_params.get('date')

    return fetch_available_time_slots(service_id, date_str)

class CreateServiceRequestWithBookingView(generics.CreateAPIView):
    """
    Create a service request with automatic booking creation and vendor notifications.
    
    Permissions:
    - app_admin: Can create for any resident
    - society_admin: Can create for residents in their society only
    - resident: Can only create for themselves
    """
    permission_classes = [AllowAny]
    def get(self, request, *args, **kwargs):
        """
        Get all service categories with their active services.
        
        Returns a list of categories, each containing its active services.
        """
        try:
            # Get all active categories with their services
            categories = ServiceCategory.objects.filter(
                is_active=True
            ).prefetch_related(
                'services'
            ).order_by('name')
            
            categories_data = []
            
            for category in categories:
                # Get active services for this category
                services = category.services.filter(is_active=True).order_by('name')
                
                services_list = []
                for service in services:
                    services_list.append({
                        'id': service.id,
                        'name': service.name,
                        'description': getattr(service, 'description', ''),
                        'duration_minutes': service.duration_minutes,
                        'price': str(getattr(service, 'price', 0)) if hasattr(service, 'price') else None,
                        'pricing_type': getattr(service, 'pricing_type', ''),
                        'unit_label': getattr(service, 'unit_label', ''),
                        'is_active': service.is_active,
                        'created_at': service.created_at.isoformat() if hasattr(service, 'created_at') else None
                    })
                
                categories_data.append({
                    'id': category.id,
                    'name': category.name,
                    'description': getattr(category, 'description', ''),
                    'icon': getattr(category, 'icon', None),
                    'services_count': len(services_list),
                    'services': services_list
                })
            
            return Response({
                'success': True,
                'message': f'Retrieved {len(categories_data)} service categor{"y" if len(categories_data) == 1 else "ies"}',
                'error': None,
                'data': {
                    'total_categories': len(categories_data),
                    'categories': categories_data
                },
                'status_code': 200
            }, status=status.HTTP_200_OK)
        
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to retrieve service categories',
                'error': {
                    'code': 'RETRIEVAL_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    def create(self, request, *args, **kwargs):
        user = request.user
        data = request.data
        
        # Extract and validate required fields
        service_id = data.get('service_id')
        description = data.get('description')
        priority = data.get('priority', 'low')
        preferred_date = data.get('preferred_date')
        preferred_time = data.get('preferred_time')
        
        # Validate required fields
        if not all([service_id, description, preferred_date, preferred_time]):
            return Response({
                'success': False,
                'message': 'Missing required fields',
                'error': {
                    'code': 'MISSING_REQUIRED_FIELDS',
                    'details': 'service_id, description, preferred_date, and preferred_time are required'
                },
                'data': None,
                'status_code':400
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Get or validate resident
        try:
            if user.user_type == 'resident':
                resident = Resident.objects.get(user=user)
            else:
                resident_id = data.get('resident_id')
                if not resident_id:
                    return Response({
                        'success': False,
                        'message': 'Resident ID is required for admin users',
                        'error': {
                            'code': 'MISSING_RESIDENT_ID',
                            'details': 'resident_id is required for admin users'
                        },
                        'data': None,
                        'status_code':400
                       
                    }, status=status.HTTP_400_BAD_REQUEST)
                
                resident = Resident.objects.get(id=resident_id)
                
                # Validate society admin permissions
                if user.user_type == 'society_admin':
                    society_admin = SocietyAdmin.objects.get(user=user)
                    if resident.society != society_admin.society:
                        return Response({
                            'success': False,
                            'message': 'Permission denied',
                            'error': {
                                'code': 'PERMISSION_DENIED',
                                'details': 'Cannot create request for resident outside your society'
                            },
                            'data': None,
                            'status_code':403
                        }, status=status.HTTP_403_FORBIDDEN)
        
        except Resident.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Resident not found',
                'error': {
                    'code': 'RESIDENT_NOT_FOUND',
                    'details': 'The specified resident does not exist'
                },
                'data': None,
                'status_code':404
            }, status=status.HTTP_404_NOT_FOUND)
        except SocietyAdmin.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Society admin not found',
                'error': {
                    'code': 'SOCIETY_ADMIN_NOT_FOUND',
                    'details': 'Society admin profile not found for this user'
                },
                'data': None,
                'status_code':404
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Error validating resident',
                'error': {
                    'code': 'VALIDATION_ERROR',
                    'details': str(e)
                },
                'data': None,
                'status_code':400
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Validate service exists and is active
        try:
            service = Service.objects.get(id=service_id, is_active=True)
        except Service.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Service not found',
                'error': {
                    'code': 'SERVICE_NOT_FOUND',
                    'details': 'The specified service does not exist or is not active'
                },
                'data': None,
                'status_code':404
            }, status=status.HTTP_404_NOT_FOUND)
        
        # Validate time slot availability
        is_valid, message, available_vendors = validate_time_slot_availability(
            service_id, preferred_date, preferred_time
        )
        
        if not is_valid:
            return Response({
                'success': False,
                'message': message,
                'error': {
                    'code': 'TIME_SLOT_UNAVAILABLE',
                    'details': message
                },
                'data': {
                    'available': False,
                    'vendors_available': 0
                },
                'status_code':400
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Check for existing service request
        try:
            existing_request = ServiceRequest.objects.filter(
                resident=resident,
                service=service,
                preferred_date=preferred_date,
                preferred_time_slot=preferred_time,
                status__in=['pending', 'assigned', 'in_progress']
            ).first()
            
            if existing_request:
                return Response({
                    'success': False,
                    'message': 'Duplicate service request',
                    'error': {
                        'code': 'DUPLICATE_REQUEST',
                        'details': (
                            f"A service request for '{service.name}' on {preferred_date} at {preferred_time} "
                            f"already exists with status '{existing_request.status}'."
                        )
                    },
                    'data': {
                        'existing_request_id': existing_request.id,
                        'existing_request_number': existing_request.request_number,
                        'existing_status': existing_request.status
                    },
                    'status_code':400
                }, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Error checking existing requests',
                'error': {
                    'code': 'DATABASE_ERROR',
                    'details': str(e)
                },
                'data': None,
                'status_code':500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
        # Create service request and booking in a transaction
        try:
            with transaction.atomic():
                # Parse date and time
                booking_date = datetime.strptime(preferred_date, '%Y-%m-%d').date()
                booking_time = datetime.strptime(preferred_time, '%H:%M').time()
                
                # Create Service Request
                service_request = ServiceRequest(
                    resident=resident,
                    society=resident.society,
                    service=service,
                    description=description,
                    priority=priority,
                    status='pending',
                    preferred_date=booking_date,
                    preferred_time_slot=preferred_time,
                    scheduled_date=booking_date,
                    scheduled_time=booking_time,
                    special_instructions=data.get('special_instructions', ''),
                    created_by=user,
                    booking_status='pending'
                )
                
                # Handle image uploads
                if not 'image_1' in request.FILES:
                    print("not here")
                if 'image_1' in request.FILES:
                    print("here", service_request.image_1)
                    service_request.image_1 = request.FILES['image_1']
                if 'image_2' in request.FILES:
                    service_request.image_2 = request.FILES['image_2']
                if 'image_3' in request.FILES:
                    service_request.image_3 = request.FILES['image_3']
                
                
                
                service_request.save()
                
                # Get config for duration
                config = get_active_time_config()
                duration = service.duration_minutes or config.slot_duration_minutes
                
                # Create booking
                booking = ServiceBooking.objects.create(
                    service_request=service_request,
                    resident=resident,
                    society=resident.society,
                    service=service,
                    booking_date=booking_date,
                    booking_time=booking_time,
                    duration_minutes=duration,
                    status='pending'
                )
                
                # Create notifications for vendors
                response_deadline = timezone.now() + timedelta(hours=24)
                notifications_created = []
                
                for vendor in available_vendors:
                    notification = VendorNotification.objects.create(
                        vendor=vendor,
                        booking=booking,
                        title=f"New Booking Request - {service.name}",
                        message=(
                            f"New booking request from {resident.user.get_full_name() or resident.user.username} "
                            f"for {booking_date} at {booking_time}. Please respond within 24 hours."
                        ),
                        response_required_by=response_deadline
                    )
                    notifications_created.append(notification)
                
                # Build image URLs
                image_urls = []
                if service_request.image_1:
                    image_urls.append(request.build_absolute_uri(service_request.image_1.url))
                if service_request.image_2:
                    image_urls.append(request.build_absolute_uri(service_request.image_2.url))
                if service_request.image_3:
                    image_urls.append(request.build_absolute_uri(service_request.image_3.url))
                
                # Prepare successful response
                return Response({
                    'success': True,
                    'message': f'Service request created successfully. {len(notifications_created)} vendor(s) notified.',
                    'error': None,
                    'data': {
                        'service_request': {
                            'id': service_request.id,
                            'request_number': service_request.request_number,
                            'status': service_request.status,
                            'booking_status': service_request.booking_status,
                            'priority': service_request.priority,
                            'description': service_request.description,
                            'special_instructions': service_request.special_instructions,
                            'created_at': service_request.created_at.isoformat(),
                            'updated_at': service_request.updated_at.isoformat()
                        },
                        'service': {
                            'id': service.id,
                            'name': service.name,
                            'category': getattr(service.category, 'name', None) if hasattr(service, 'category') else None,
                            'duration_minutes': duration
                        },
                        'resident': {
                            'id': resident.id,
                            'name': resident.user.get_full_name() or resident.user.username,
                            'email': resident.user.email,
                            'phone': getattr(resident.user, 'phone_number', None)
                        },
                        'society': {
                            'id': resident.society.id,
                            'name': resident.society.name
                        },
                        'booking': {
                            'id': booking.id,
                            'booking_date': str(booking.booking_date),
                            'booking_time': str(booking.booking_time),
                            'duration_minutes': booking.duration_minutes,
                            'status': booking.status
                        },
                        'images': image_urls,
                        'vendors_notified': [
                            {
                                'id': v.id,
                                'vendor_name': v.user.get_full_name() or v.user.username,
                                'email': v.user.email,
                                'phone': getattr(v.user, 'phone_number', None),
                            } for v in available_vendors
                        ],
                        'notification_details': {
                            'total_notified': len(notifications_created),
                            'response_deadline': response_deadline.isoformat()
                        }
                    },
                    'status_code':201
                }, status=status.HTTP_201_CREATED)
                
        
        except ValueError as e:
            return Response({
                'success': False,
                'message': 'Invalid date or time format',
                'error': {
                    'code': 'INVALID_FORMAT',
                    'details': f'Invalid date or time format: {str(e)}. Expected date: YYYY-MM-DD, time: HH:MM'
                },
                'data': None
            }, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to create service request',
                'error': {
                    'code': 'CREATION_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code':500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class CompletedServiceRequestListView(generics.ListAPIView):
    """
    List all completed service requests created by the authenticated resident.
    
    Permissions:
    - resident: Returns their own completed requests
    - society_admin: Returns completed requests for residents in their society
    - app_admin: Returns all completed requests
    """
    permission_classes = [IsAuthenticated]
    
    def list(self, request, *args, **kwargs):
        user = request.user
        
        try:
            # Build queryset based on user type
            if user.user_type == 'resident':
                try:
                    resident = Resident.objects.get(user=user)
                    queryset = ServiceRequest.objects.filter(
                        resident=resident,
                        status='completed'
                    ).select_related(
                        'service',
                        'resident',
                        'resident__user',
                        'society',
                        'assigned_vendor',
                        'assigned_vendor__user'
                    ).order_by('-completed_at', '-updated_at')
                    
                except Resident.DoesNotExist:
                    return Response({
                        'success': False,
                        'message': 'Resident profile not found',
                        'error': {
                            'code': 'RESIDENT_NOT_FOUND',
                            'details': 'No resident profile associated with this user'
                        },
                        'data': None,
                        'status_code': 404
                    }, status=status.HTTP_404_NOT_FOUND)
                    
            elif user.user_type == 'society_admin':
                try:
                    society_admin = SocietyAdmin.objects.get(user=user)
                    queryset = ServiceRequest.objects.filter(
                        society=society_admin.society,
                        status='completed'
                    ).select_related(
                        'service',
                        'resident',
                        'resident__user',
                        'society',
                        'assigned_vendor',
                        'assigned_vendor__user'
                    ).order_by('-completed_at', '-updated_at')
                    
                except SocietyAdmin.DoesNotExist:
                    return Response({
                        'success': False,
                        'message': 'Society admin profile not found',
                        'error': {
                            'code': 'SOCIETY_ADMIN_NOT_FOUND',
                            'details': 'No society admin profile associated with this user'
                        },
                        'data': None,
                        'status_code': 404
                    }, status=status.HTTP_404_NOT_FOUND)
                    
            elif user.user_type == 'app_admin':
                queryset = ServiceRequest.objects.filter(
                    status='completed'
                ).select_related(
                    'service',
                    'resident',
                    'resident__user',
                    'society',
                    'assigned_vendor',
                    'assigned_vendor__user'
                ).order_by('-completed_at', '-updated_at')
                
            else:
                return Response({
                    'success': False,
                    'message': 'Invalid user type',
                    'error': {
                        'code': 'INVALID_USER_TYPE',
                        'details': 'User type not recognized'
                    },
                    'data': None,
                    'status_code': 403
                }, status=status.HTTP_403_FORBIDDEN)
            
            # Build response data
            service_requests = []
            for sr in queryset:
                # Get booking details - try to get the related booking
                try:
                    booking = ServiceBooking.objects.filter(service_request=sr).first()
                except:
                    booking = None
                
                # Build image URLs with field names
                image_urls = []
                for field_name in ['image_1', 'image_2', 'image_3']:
                    image_field = getattr(sr, field_name)
                    if image_field:
                        image_urls.append({
                            'name': field_name,
                            'url': request.build_absolute_uri(image_field.url)
                        })
                
                service_requests.append({
                    'id': sr.id,
                    'request_number': sr.request_number,
                    'status': sr.status,
                    'booking_status': sr.booking_status,
                    'priority': sr.priority,
                    'description': sr.description,
                    'special_instructions': sr.special_instructions,
                    'service': {
                        'id': sr.service.id,
                        'name': sr.service.name,
                        'category': getattr(sr.service.category, 'name', None) if hasattr(sr.service, 'category') else None
                    },
                    'resident': {
                        'id': sr.resident.id,
                        'name': sr.resident.user.get_full_name() or sr.resident.user.username,
                        'email': sr.resident.user.email,
                        'phone': getattr(sr.resident.user, 'phone_number', None)
                    },
                    'society': {
                        'id': sr.society.id,
                        'name': sr.society.name
                    },
                    'assigned_vendor': {
                        'id': sr.assigned_vendor.id,
                        'name': sr.assigned_vendor.user.get_full_name() or sr.assigned_vendor.user.username,
                        'email': sr.assigned_vendor.user.email,
                        'phone': getattr(sr.assigned_vendor.user, 'phone_number', None),
                        'company_name': getattr(sr.assigned_vendor, 'company_name', None)
                    } if sr.assigned_vendor else None,
                    'booking': {
                        'id': booking.id,
                        'booking_date': str(booking.booking_date),
                        'booking_time': str(booking.booking_time),
                        'duration_minutes': booking.duration_minutes,
                        'status': booking.status
                    } if booking else None,
                    'images': image_urls,
                    'preferred_date': str(sr.preferred_date) if sr.preferred_date else None,
                    'preferred_time_slot': sr.preferred_time_slot,
                    'scheduled_date': str(sr.scheduled_date) if sr.scheduled_date else None,
                    'scheduled_time': str(sr.scheduled_time) if sr.scheduled_time else None,
                    'completed_at': sr.completed_at.isoformat() if sr.completed_at else None,
                    'created_at': sr.created_at.isoformat(),
                    'updated_at': sr.updated_at.isoformat()
                })
            
            return Response({
                'success': True,
                'message': f'Retrieved {len(service_requests)} completed service request(s)',
                'error': None,
                'data': {
                    'count': len(service_requests),
                    'service_requests': service_requests
                },
                'status_code': 200
            }, status=status.HTTP_200_OK)
            
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to retrieve service requests',
                'error': {
                    'code': 'RETRIEVAL_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class PendingServiceRequestListView(generics.ListAPIView):
    """
    List all service requests (excluding completed) created by the authenticated resident.
    
    Includes statuses: pending, assigned, in_progress, cancelled, etc.
    
    Permissions:
    - resident: Returns their own non-completed requests
    - society_admin: Returns non-completed requests for residents in their society
    - app_admin: Returns all non-completed requests
    """
    permission_classes = [IsAuthenticated]
    
    def list(self, request, *args, **kwargs):
        user = request.user
        
        try:
            # Build queryset based on user type
            if user.user_type == 'resident':
                try:
                    resident = Resident.objects.get(user=user)
                    queryset = ServiceRequest.objects.filter(
                        resident=resident
                    ).exclude(
                        status='completed'
                    ).select_related(
                        'service',
                        'resident',
                        'resident__user',
                        'society',
                        'assigned_vendor',
                        'assigned_vendor__user'
                    ).order_by('-created_at')
                    
                except Resident.DoesNotExist:
                    return Response({
                        'success': False,
                        'message': 'Resident profile not found',
                        'error': {
                            'code': 'RESIDENT_NOT_FOUND',
                            'details': 'No resident profile associated with this user'
                        },
                        'data': None,
                        'status_code': 404
                    }, status=status.HTTP_404_NOT_FOUND)
                    
            elif user.user_type == 'society_admin':
                try:
                    society_admin = SocietyAdmin.objects.get(user=user)
                    queryset = ServiceRequest.objects.filter(
                        society=society_admin.society
                    ).exclude(
                        status='completed'
                    ).select_related(
                        'service',
                        'resident',
                        'resident__user',
                        'society',
                        'assigned_vendor',
                        'assigned_vendor__user'
                    ).order_by('-created_at')
                    
                except SocietyAdmin.DoesNotExist:
                    return Response({
                        'success': False,
                        'message': 'Society admin profile not found',
                        'error': {
                            'code': 'SOCIETY_ADMIN_NOT_FOUND',
                            'details': 'No society admin profile associated with this user'
                        },
                        'data': None,
                        'status_code': 404
                    }, status=status.HTTP_404_NOT_FOUND)
                    
            elif user.user_type == 'app_admin':
                queryset = ServiceRequest.objects.exclude(
                    status='completed'
                ).select_related(
                    'service',
                    'resident',
                    'resident__user',
                    'society',
                    'assigned_vendor',
                    'assigned_vendor__user'
                ).order_by('-created_at')
                
            else:
                return Response({
                    'success': False,
                    'message': 'Invalid user type',
                    'error': {
                        'code': 'INVALID_USER_TYPE',
                        'details': 'User type not recognized'
                    },
                    'data': None,
                    'status_code': 403
                }, status=status.HTTP_403_FORBIDDEN)
            
            # Build response data
            service_requests = []
            for sr in queryset:
                # Get booking details - try to get the related booking
                try:
                    booking = ServiceBooking.objects.filter(service_request=sr).first()
                except:
                    booking = None
                
                # Build image URLs
                # Build image URLs with field names
                image_urls = []
                for field_name in ['image_1', 'image_2', 'image_3']:
                    image_field = getattr(sr, field_name)
                    if image_field:
                        image_urls.append({
                            'name': field_name,
                            'url': request.build_absolute_uri(image_field.url)
                        })

                
                service_requests.append({
                    'id': sr.id,
                    'request_number': sr.request_number,
                    'status': sr.status,
                    'booking_status': sr.booking_status,
                    'priority': sr.priority,
                    'description': sr.description,
                    'special_instructions': sr.special_instructions,
                    'service': {
                        'id': sr.service.id,
                        'name': sr.service.name,
                        'category': getattr(sr.service.category, 'name', None) if hasattr(sr.service, 'category') else None
                    },
                    'resident': {
                        'id': sr.resident.id,
                        'name': sr.resident.user.get_full_name() or sr.resident.user.username,
                        'email': sr.resident.user.email,
                        'phone': getattr(sr.resident.user, 'phone_number', None)
                    },
                    'society': {
                        'id': sr.society.id,
                        'name': sr.society.name
                    },
                    'assigned_vendor': {
                        'id': sr.assigned_vendor.id,
                        'name': sr.assigned_vendor.user.get_full_name() or sr.assigned_vendor.user.username,
                        'email': sr.assigned_vendor.user.email,
                        'phone': getattr(sr.assigned_vendor.user, 'phone_number', None),
                        'company_name': getattr(sr.assigned_vendor, 'company_name', None)
                    } if sr.assigned_vendor else None,
                    'booking': {
                        'id': booking.id,
                        'booking_date': str(booking.booking_date),
                        'booking_time': str(booking.booking_time),
                        'duration_minutes': booking.duration_minutes,
                        'status': booking.status
                    } if booking else None,
                    'images': image_urls,
                    'preferred_date': str(sr.preferred_date) if sr.preferred_date else None,
                    'preferred_time_slot': sr.preferred_time_slot,
                    'scheduled_date': str(sr.scheduled_date) if sr.scheduled_date else None,
                    'scheduled_time': str(sr.scheduled_time) if sr.scheduled_time else None,
                    'completed_at': sr.completed_at.isoformat() if sr.completed_at else None,
                    'created_at': sr.created_at.isoformat(),
                    'updated_at': sr.updated_at.isoformat()
                })
            
            return Response({
                'success': True,
                'message': f'Retrieved {len(service_requests)} pending/active service request(s)',
                'error': None,
                'data': {
                    'count': len(service_requests),
                    'service_requests': service_requests
                },
                'status_code': 200
            }, status=status.HTTP_200_OK)
            
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to retrieve service requests',
                'error': {
                    'code': 'RETRIEVAL_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class UpdateServiceRequestView(generics.UpdateAPIView):
    """
    Update service request (PATCH for partial update, PUT for full update).
    
    Only editable when status is 'pending'.
    
    PATCH /api/service-request/{id}/
    PUT /api/service-request/{id}/
    
    Permissions:
    - resident: Can update only their own requests
    - society_admin: Can update requests in their society
    - app_admin: Can update any request
    """
    permission_classes = [IsAuthenticated]
    
    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)  # True for PATCH, False for PUT
        service_request_id = kwargs.get('pk')
        user = request.user
        data = request.data
        
        # Get service request
        try:
            service_request = ServiceRequest.objects.select_related(
                'resident',
                'resident__user',
                'service',
                'society',
                'assigned_vendor'
            ).get(id=service_request_id)
        except ServiceRequest.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Service request not found',
                'error': {
                    'code': 'SERVICE_REQUEST_NOT_FOUND',
                    'details': 'The specified service request does not exist'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        
        # Check permissions
        if user.user_type == 'resident':
            try:
                resident = Resident.objects.get(user=user)
                if service_request.resident != resident:
                    return Response({
                        'success': False,
                        'message': 'Permission denied',
                        'error': {
                            'code': 'PERMISSION_DENIED',
                            'details': 'You can only update your own service requests'
                        },
                        'data': None,
                        'status_code': 403
                    }, status=status.HTTP_403_FORBIDDEN)
            except Resident.DoesNotExist:
                return Response({
                    'success': False,
                    'message': 'Resident profile not found',
                    'error': {
                        'code': 'RESIDENT_NOT_FOUND',
                        'details': 'No resident profile associated with this user'
                    },
                    'data': None,
                    'status_code': 404
                }, status=status.HTTP_404_NOT_FOUND)
        
        elif user.user_type == 'society_admin':
            try:
                society_admin = SocietyAdmin.objects.get(user=user)
                if service_request.society != society_admin.society:
                    return Response({
                        'success': False,
                        'message': 'Permission denied',
                        'error': {
                            'code': 'PERMISSION_DENIED',
                            'details': 'You can only update requests in your society'
                        },
                        'data': None,
                        'status_code': 403
                    }, status=status.HTTP_403_FORBIDDEN)
            except SocietyAdmin.DoesNotExist:
                return Response({
                    'success': False,
                    'message': 'Society admin profile not found',
                    'error': {
                        'code': 'SOCIETY_ADMIN_NOT_FOUND',
                        'details': 'No society admin profile associated with this user'
                    },
                    'data': None,
                    'status_code': 404
                }, status=status.HTTP_404_NOT_FOUND)
        
        # Check if status is pending (only editable in pending status)
        if service_request.status != 'pending':
            return Response({
                'success': False,
                'message': 'Service request cannot be edited',
                'error': {
                    'code': 'NOT_EDITABLE',
                    'details': f'Service request can only be edited when status is "pending". Current status: "{service_request.status}"'
                },
                'data': {
                    'current_status': service_request.status,
                    'editable_status': 'pending'
                },
                'status_code': 400
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Validate required fields for PUT request
        if not partial:
            required_fields = ['service_id', 'description', 'preferred_date', 'preferred_time', 'priority']
            missing_fields = [field for field in required_fields if field not in data]
            if missing_fields:
                return Response({
                    'success': False,
                    'message': 'Missing required fields for full update',
                    'error': {
                        'code': 'MISSING_REQUIRED_FIELDS',
                        'details': f'PUT request requires all fields. Missing: {", ".join(missing_fields)}'
                    },
                    'data': None,
                    'status_code': 400
                }, status=status.HTTP_400_BAD_REQUEST)
        
        # Start update process
        try:
            with transaction.atomic():
                # Update service if provided
                if 'service_id' in data:
                    try:
                        new_service = Service.objects.get(id=data['service_id'], is_active=True)
                        service_request.service = new_service
                    except Service.DoesNotExist:
                        return Response({
                            'success': False,
                            'message': 'Service not found',
                            'error': {
                                'code': 'SERVICE_NOT_FOUND',
                                'details': 'The specified service does not exist or is not active'
                            },
                            'data': None,
                            'status_code': 404
                        }, status=status.HTTP_404_NOT_FOUND)
                
                # Update description
                if 'description' in data:
                    service_request.description = data['description']
                
                # Update priority
                if 'priority' in data:
                    if data['priority'] not in ['low', 'medium', 'high']:
                        return Response({
                            'success': False,
                            'message': 'Invalid priority value',
                            'error': {
                                'code': 'INVALID_PRIORITY',
                                'details': 'Priority must be one of: low, medium, high'
                            },
                            'data': None,
                            'status_code': 400
                        }, status=status.HTTP_400_BAD_REQUEST)
                    service_request.priority = data['priority']
                

                
                # Update special instructions
                if 'special_instructions' in data:
                    service_request.special_instructions = data['special_instructions']
                
                # Check if date/time is being updated
                date_time_updated = False
                new_preferred_date = data.get('preferred_date')
                new_preferred_time = data.get('preferred_time')
                
                if new_preferred_date or new_preferred_time:
                    # Use existing values if not provided
                    check_date = new_preferred_date or str(service_request.preferred_date)
                    check_time = new_preferred_time or service_request.preferred_time_slot
                    check_service_id = data.get('service_id', service_request.service.id)
                    
                    # Validate time slot availability
                    is_valid, message, available_vendors = validate_time_slot_availability(
                        check_service_id, check_date, check_time
                    )
                    
                    if not is_valid:
                        return Response({
                            'success': False,
                            'message': message,
                            'error': {
                                'code': 'TIME_SLOT_UNAVAILABLE',
                                'details': message
                            },
                            'data': {
                                'available': False,
                                'vendors_available': 0
                            },
                            'status_code': 400
                        }, status=status.HTTP_400_BAD_REQUEST)
                    
                    date_time_updated = True
                
                # Update preferred date and time
                if new_preferred_date:
                    try:
                        parsed_date = datetime.strptime(new_preferred_date, '%Y-%m-%d').date()
                        service_request.preferred_date = parsed_date
                        service_request.scheduled_date = parsed_date
                    except ValueError as e:
                        return Response({
                            'success': False,
                            'message': 'Invalid date format',
                            'error': {
                                'code': 'INVALID_DATE_FORMAT',
                                'details': f'Date must be in YYYY-MM-DD format. Error: {str(e)}'
                            },
                            'data': None,
                            'status_code': 400
                        }, status=status.HTTP_400_BAD_REQUEST)
                
                if new_preferred_time:
                    try:
                        parsed_time = datetime.strptime(new_preferred_time, '%H:%M').time()
                        service_request.preferred_time_slot = new_preferred_time
                        service_request.scheduled_time = parsed_time
                    except ValueError as e:
                        return Response({
                            'success': False,
                            'message': 'Invalid time format',
                            'error': {
                                'code': 'INVALID_TIME_FORMAT',
                                'details': f'Time must be in HH:MM format (24-hour). Error: {str(e)}'
                            },
                            'data': None,
                            'status_code': 400
                        }, status=status.HTTP_400_BAD_REQUEST)
                
                # Update images if provided
                if 'image_1' in request.FILES:
                    service_request.image_1 = request.FILES['image_1']
                if 'image_2' in request.FILES:
                    service_request.image_2 = request.FILES['image_2']
                if 'image_3' in request.FILES:
                    service_request.image_3 = request.FILES['image_3']
                
                # Allow removing images by passing null/empty
                if 'remove_image_1' in data and data['remove_image_1']:
                    service_request.image_1 = None
                if 'remove_image_2' in data and data['remove_image_2']:
                    service_request.image_2 = None
                if 'remove_image_3' in data and data['remove_image_3']:
                    service_request.image_3 = None
                
                service_request.save()
                
                # Update booking if date/time changed
                if date_time_updated:
                    try:
                        booking = ServiceBooking.objects.filter(service_request=service_request).first()
                        if booking:
                            booking.booking_date = service_request.scheduled_date
                            booking.booking_time = service_request.scheduled_time
                            if 'service_id' in data:
                                booking.service = service_request.service
                                # Update duration if service changed
                                config = get_active_time_config()
                                booking.duration_minutes = service_request.service.duration_minutes or config.slot_duration_minutes
                            booking.save()
                            
                            # Re-notify vendors about the change
                            VendorNotification.objects.filter(booking=booking).update(is_read=True)
                            
                            response_deadline = timezone.now() + timedelta(hours=24)
                            for vendor in available_vendors:
                                VendorNotification.objects.create(
                                    vendor=vendor,
                                    booking=booking,
                                    title=f"Updated Booking Request - {service_request.service.name}",
                                    message=(
                                        f"Booking request updated by {service_request.resident.user.get_full_name() or service_request.resident.user.username} "
                                        f"for {booking.booking_date} at {booking.booking_time}. Please respond within 24 hours."
                                    ),
                                    response_required_by=response_deadline
                                )
                    except Exception as e:
                        # Log but don't fail the update
                        pass
                
                # Build image URLs with field names
                image_urls = []
                for field_name in ['image_1', 'image_2', 'image_3']:
                    image_field = getattr(service_request, field_name)
                    if image_field:
                        image_urls.append({
                            'name': field_name,
                            'url': request.build_absolute_uri(image_field.url)
                        })

                
                # Get booking details
                try:
                    booking = ServiceBooking.objects.filter(service_request=service_request).first()
                except:
                    booking = None
                
                return Response({
                    'success': True,
                    'message': 'Service request updated successfully',
                    'error': None,
                    'data': {
                        'service_request': {
                            'id': service_request.id,
                            'request_number': service_request.request_number,
                            'status': service_request.status,
                            'booking_status': service_request.booking_status,
                            'priority': service_request.priority,
                            'description': service_request.description,
                            'special_instructions': service_request.special_instructions,
                            'created_at': service_request.created_at.isoformat(),
                            'updated_at': service_request.updated_at.isoformat()
                        },
                        'service': {
                            'id': service_request.service.id,
                            'name': service_request.service.name,
                            'category': getattr(service_request.service.category, 'name', None) if hasattr(service_request.service, 'category') else None
                        },
                        'resident': {
                            'id': service_request.resident.id,
                            'name': service_request.resident.user.get_full_name() or service_request.resident.user.username,
                            'email': service_request.resident.user.email,
                            'phone': getattr(service_request.resident.user, 'phone_number', None)
                        },
                        'society': {
                            'id': service_request.society.id,
                            'name': service_request.society.name
                        },
                        'booking': {
                            'id': booking.id,
                            'booking_date': str(booking.booking_date),
                            'booking_time': str(booking.booking_time),
                            'duration_minutes': booking.duration_minutes,
                            'status': booking.status
                        } if booking else None,
                        'images': image_urls,
                        'preferred_date': str(service_request.preferred_date) if service_request.preferred_date else None,
                        'preferred_time_slot': service_request.preferred_time_slot,
                        'scheduled_date': str(service_request.scheduled_date) if service_request.scheduled_date else None,
                        'scheduled_time': str(service_request.scheduled_time) if service_request.scheduled_time else None,
                        'date_time_updated': date_time_updated
                    },
                    'status_code': 200
                }, status=status.HTTP_200_OK)
        
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to update service request',
                'error': {
                    'code': 'UPDATE_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    def partial_update(self, request, *args, **kwargs):
        """Handle PATCH requests"""
        kwargs['partial'] = True
        return self.update(request, *args, **kwargs)
    
class DeleteServiceRequestView(generics.DestroyAPIView):
    """
    Delete service request.
    
    Only deletable when status is 'pending'.
    
    DELETE /api/service-request/{id}/
    
    Permissions:
    - resident: Can delete only their own requests
    - society_admin: Can delete requests in their society
    - app_admin: Can delete any request
    """
    permission_classes = [IsAuthenticated]
    
    def destroy(self, request, *args, **kwargs):
        service_request_id = kwargs.get('pk')
        user = request.user
        
        # Get service request
        try:
            service_request = ServiceRequest.objects.select_related(
                'resident',
                'resident__user',
                'service',
                'society',
                'assigned_vendor'
            ).get(id=service_request_id)
        except ServiceRequest.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Service request not found',
                'error': {
                    'code': 'SERVICE_REQUEST_NOT_FOUND',
                    'details': 'The specified service request does not exist'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        
        # Check permissions
        if user.user_type == 'resident':
            try:
                resident = Resident.objects.get(user=user)
                if service_request.resident != resident:
                    return Response({
                        'success': False,
                        'message': 'Permission denied',
                        'error': {
                            'code': 'PERMISSION_DENIED',
                            'details': 'You can only delete your own service requests'
                        },
                        'data': None,
                        'status_code': 403
                    }, status=status.HTTP_403_FORBIDDEN)
            except Resident.DoesNotExist:
                return Response({
                    'success': False,
                    'message': 'Resident profile not found',
                    'error': {
                        'code': 'RESIDENT_NOT_FOUND',
                        'details': 'No resident profile associated with this user'
                    },
                    'data': None,
                    'status_code': 404
                }, status=status.HTTP_404_NOT_FOUND)
        
        elif user.user_type == 'society_admin':
            try:
                society_admin = SocietyAdmin.objects.get(user=user)
                if service_request.society != society_admin.society:
                    return Response({
                        'success': False,
                        'message': 'Permission denied',
                        'error': {
                            'code': 'PERMISSION_DENIED',
                            'details': 'You can only delete requests in your society'
                        },
                        'data': None,
                        'status_code': 403
                    }, status=status.HTTP_403_FORBIDDEN)
            except SocietyAdmin.DoesNotExist:
                return Response({
                    'success': False,
                    'message': 'Society admin profile not found',
                    'error': {
                        'code': 'SOCIETY_ADMIN_NOT_FOUND',
                        'details': 'No society admin profile associated with this user'
                    },
                    'data': None,
                    'status_code': 404
                }, status=status.HTTP_404_NOT_FOUND)
        
        # Check if status is pending (only deletable in pending status)
        if service_request.status != 'pending':
            return Response({
                'success': False,
                'message': 'Service request cannot be deleted',
                'error': {
                    'code': 'NOT_DELETABLE',
                    'details': f'Service request can only be deleted when status is "pending". Current status: "{service_request.status}"'
                },
                'data': {
                    'current_status': service_request.status,
                    'deletable_status': 'pending',
                    'request_id': service_request.id,
                    'request_number': service_request.request_number
                },
                'status_code': 400
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Store details before deletion
        deleted_data = {
            'id': service_request.id,
            'request_number': service_request.request_number,
            'service_name': service_request.service.name,
            'description': service_request.description,
            'preferred_date': str(service_request.preferred_date) if service_request.preferred_date else None,
            'preferred_time': service_request.preferred_time_slot,
            'created_at': service_request.created_at.isoformat(),
            'deleted_at': timezone.now().isoformat()
        }
        
        # Delete service request
        try:
            with transaction.atomic():
                # Delete associated booking and notifications
                bookings = ServiceBooking.objects.filter(service_request=service_request)
                for booking in bookings:
                    # Delete vendor notifications
                    VendorNotification.objects.filter(booking=booking).delete()
                    booking.delete()
                
                # Delete the service request
                service_request.delete()
                
                return Response({
                    'success': True,
                    'message': 'Service request deleted successfully',
                    'error': None,
                    'data': {
                        'deleted_request': deleted_data
                    },
                    'status_code': 200
                }, status=status.HTTP_200_OK)
        
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to delete service request',
                'error': {
                    'code': 'DELETE_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class ComplaintListCreateView(generics.ListCreateAPIView):
    """
    GET: List complaints (with filters and sorting)
    POST: Create a new complaint (Resident only)
    """
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]
    
    # Define valid choices
    VALID_PRIORITIES = ['low', 'medium', 'high', 'urgent']
    VALID_STATUSES = ['pending', 'resolved', 'rejected']
    ALLOWED_SORT_FIELDS = ['created_at', '-created_at', 'priority', '-priority', 'status', '-status']
    
    def get(self, request, *args, **kwargs):
        """List complaints with filters and sorting"""
        user = request.user
        
        # Query parameters for filtering and sorting
        status_filter = request.query_params.get('status', None)
        category_filter = request.query_params.get('category', None)
        priority_filter = request.query_params.get('priority', None)
        search = request.query_params.get('search', None)
        sort_by = request.query_params.get('sort_by', '-created_at')
        
        # Validate status filter
        if status_filter and status_filter not in self.VALID_STATUSES:
            return Response({
                'success': False,
                'message': 'Invalid status filter',
                'error': {
                    'code': 'INVALID_STATUS',
                    'details': f'Status must be one of: {", ".join(self.VALID_STATUSES)}'
                },
                'data': None,
                'status_code': 400
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Validate priority filter
        if priority_filter and priority_filter not in self.VALID_PRIORITIES:
            return Response({
                'success': False,
                'message': 'Invalid priority filter',
                'error': {
                    'code': 'INVALID_PRIORITY',
                    'details': f'Priority must be one of: {", ".join(self.VALID_PRIORITIES)}'
                },
                'data': None,
                'status_code': 400
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Validate sort_by
        if sort_by not in self.ALLOWED_SORT_FIELDS:
            return Response({
                'success': False,
                'message': 'Invalid sort field',
                'error': {
                    'code': 'INVALID_SORT_FIELD',
                    'details': f'sort_by must be one of: {", ".join(self.ALLOWED_SORT_FIELDS)}'
                },
                'data': None,
                'status_code': 400
            }, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            # Build queryset based on user type
            if user.user_type == 'resident':
                resident = Resident.objects.get(user=user)
                queryset = Complaint.objects.filter(
                    resident=resident
                ).select_related(
                    'category',
                    'resident',
                    'resident__user',
                    'society',
                    'reviewed_by'
                )
            elif user.user_type == 'society_admin':
                society_admin = SocietyAdmin.objects.get(user=user)
                queryset = Complaint.objects.filter(
                    society=society_admin.society
                ).select_related(
                    'category',
                    'resident',
                    'resident__user',
                    'society',
                    'reviewed_by'
                )
            else:
                return Response({
                    'success': False,
                    'message': 'Only residents and society admins can access complaints',
                    'error': {
                        'code': 'PERMISSION_DENIED',
                        'details': 'Invalid user type'
                    },
                    'data': None,
                    'status_code': 403
                }, status=status.HTTP_403_FORBIDDEN)
            
            # Apply filters
            if status_filter:
                queryset = queryset.filter(status=status_filter)
            if category_filter:
                # Validate category_filter is numeric
                try:
                    category_id = int(category_filter)
                    queryset = queryset.filter(category_id=category_id)
                except (ValueError, TypeError):
                    return Response({
                        'success': False,
                        'message': 'Invalid category filter',
                        'error': {
                            'code': 'INVALID_CATEGORY',
                            'details': 'Category ID must be a valid number'
                        },
                        'data': None,
                        'status_code': 400
                    }, status=status.HTTP_400_BAD_REQUEST)
            if priority_filter:
                queryset = queryset.filter(priority=priority_filter)
            if search:
                queryset = queryset.filter(
                    Q(title__icontains=search) | 
                    Q(description__icontains=search) |
                    Q(complaint_number__icontains=search)
                )
            
            # Apply sorting
            queryset = queryset.order_by(sort_by)
            
            # Build response data
            complaints_data = []
            for complaint in queryset:
                # Build image URLs
                image_urls = []
                if complaint.image_1:
                    image_urls.append(request.build_absolute_uri(complaint.image_1.url))
                if complaint.image_2:
                    image_urls.append(request.build_absolute_uri(complaint.image_2.url))
                if complaint.image_3:
                    image_urls.append(request.build_absolute_uri(complaint.image_3.url))
                
                complaints_data.append({
                    'id': complaint.id,
                    'complaint_number': complaint.complaint_number,
                    'title': complaint.title,
                    'description': complaint.description,
                    'status': complaint.status,
                    'priority': complaint.priority,
                    'category': {
                        'id': complaint.category.id,
                        'name': complaint.category.name
                    },
                    'resident': {
                        'id': complaint.resident.id,
                        'name': complaint.resident.user.get_full_name() or complaint.resident.user.username,
                        'flat_number': complaint.resident.flat_number,
                        'tower': complaint.resident.tower
                    },
                    'images': image_urls,
                    'reviewed_by': {
                        'id': complaint.reviewed_by.id,
                        'name': complaint.reviewed_by.get_full_name() or complaint.reviewed_by.username
                    } if complaint.reviewed_by else None,
                    'reviewed_at': complaint.reviewed_at.isoformat() if complaint.reviewed_at else None,
                    'review_notes': complaint.review_notes,
                    'is_editable': complaint.is_editable(),
                    'can_add_comment': complaint.can_add_comment(),
                    'created_at': complaint.created_at.isoformat(),
                    'updated_at': complaint.updated_at.isoformat()
                })
            
            return Response({
                'success': True,
                'message': f'Retrieved {len(complaints_data)} complaint(s)',
                'error': None,
                'data': {
                    'count': len(complaints_data),
                    'filters_applied': {
                        'status': status_filter,
                        'category': category_filter,
                        'priority': priority_filter,
                        'search': search,
                        'sort_by': sort_by
                    },
                    'complaints': complaints_data
                },
                'status_code': 200
            }, status=status.HTTP_200_OK)
        
        except Resident.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Resident profile not found',
                'error': {
                    'code': 'RESIDENT_NOT_FOUND',
                    'details': 'No resident profile associated with this user'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except SocietyAdmin.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Society admin profile not found',
                'error': {
                    'code': 'SOCIETY_ADMIN_NOT_FOUND',
                    'details': 'No society admin profile associated with this user'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to retrieve complaints',
                'error': {
                    'code': 'RETRIEVAL_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    def post(self, request, *args, **kwargs):
        """Create a new complaint (Resident only)"""
        user = request.user
        data = request.data
        
        # Only residents can create complaints
        if user.user_type != 'resident':
            return Response({
                'success': False,
                'message': 'Only residents can create complaints',
                'error': {
                    'code': 'PERMISSION_DENIED',
                    'details': 'Only residents can create complaints'
                },
                'data': None,
                'status_code': 403
            }, status=status.HTTP_403_FORBIDDEN)
        
        # Validate required fields
        required_fields = ['category_id', 'title', 'description', 'priority']
        missing_fields = [field for field in required_fields if not data.get(field)]
        
        if missing_fields:
            return Response({
                'success': False,
                'message': 'Missing required fields',
                'error': {
                    'code': 'MISSING_REQUIRED_FIELDS',
                    'details': f'The following fields are required: {", ".join(missing_fields)}'
                },
                'data': None,
                'status_code': 400
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Validate priority value
        priority = data.get('priority', '').lower().strip()
        if priority not in self.VALID_PRIORITIES:
            return Response({
                'success': False,
                'message': 'Invalid priority value',
                'error': {
                    'code': 'INVALID_PRIORITY',
                    'details': f'Priority must be one of: {", ".join(self.VALID_PRIORITIES)}. Got: {priority}'
                },
                'data': None,
                'status_code': 400
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Validate title and description length
        title = data.get('title', '').strip()
        description = data.get('description', '').strip()
        
        if len(title) < 5:
            return Response({
                'success': False,
                'message': 'Title too short',
                'error': {
                    'code': 'INVALID_TITLE',
                    'details': 'Title must be at least 5 characters long'
                },
                'data': None,
                'status_code': 400
            }, status=status.HTTP_400_BAD_REQUEST)
        
        if len(title) > 200:
            return Response({
                'success': False,
                'message': 'Title too long',
                'error': {
                    'code': 'INVALID_TITLE',
                    'details': 'Title must not exceed 200 characters'
                },
                'data': None,
                'status_code': 400
            }, status=status.HTTP_400_BAD_REQUEST)
        
        if len(description) < 10:
            return Response({
                'success': False,
                'message': 'Description too short',
                'error': {
                    'code': 'INVALID_DESCRIPTION',
                    'details': 'Description must be at least 10 characters long'
                },
                'data': None,
                'status_code': 400
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Validate category_id is numeric
        try:
            category_id = int(data.get('category_id'))
        except (ValueError, TypeError):
            return Response({
                'success': False,
                'message': 'Invalid category ID',
                'error': {
                    'code': 'INVALID_CATEGORY_ID',
                    'details': 'Category ID must be a valid number'
                },
                'data': None,
                'status_code': 400
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Validate image file types (if provided)
        allowed_image_types = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif']
        for i in range(1, 4):
            image_field = f'image_{i}'
            if image_field in request.FILES:
                image_file = request.FILES[image_field]
                if image_file.content_type not in allowed_image_types:
                    return Response({
                        'success': False,
                        'message': f'Invalid file type for {image_field}',
                        'error': {
                            'code': 'INVALID_FILE_TYPE',
                            'details': f'Only JPEG, JPG, PNG, and GIF images are allowed. Got: {image_file.content_type}'
                        },
                        'data': None,
                        'status_code': 400
                    }, status=status.HTTP_400_BAD_REQUEST)
                
                # Check file size (max 5MB)
                max_size = 5 * 1024 * 1024  # 5MB in bytes
                if image_file.size > max_size:
                    return Response({
                        'success': False,
                        'message': f'File size too large for {image_field}',
                        'error': {
                            'code': 'FILE_TOO_LARGE',
                            'details': f'Image size must not exceed 5MB. Got: {image_file.size / (1024 * 1024):.2f}MB'
                        },
                        'data': None,
                        'status_code': 400
                    }, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            resident = Resident.objects.get(user=user)
            category = ComplaintCategory.objects.get(
                id=category_id,
                society=resident.society,
                is_active=True
            )
            
            # Create complaint first without images
            complaint = Complaint(
                resident=resident,
                society=resident.society,
                category=category,
                title=title,
                description=description,
                priority=priority,
                created_by=user
            )
            
            # Handle image uploads BEFORE saving
            if 'image_1' in request.FILES:
                complaint.image_1 = request.FILES['image_1']
            if 'image_2' in request.FILES:
                complaint.image_2 = request.FILES['image_2']
            if 'image_3' in request.FILES:
                complaint.image_3 = request.FILES['image_3']
            
            # Now save with images
            complaint.save()
            
            # Build image URLs
            image_urls = []
            if complaint.image_1:
                image_urls.append(request.build_absolute_uri(complaint.image_1.url))
            if complaint.image_2:
                image_urls.append(request.build_absolute_uri(complaint.image_2.url))
            if complaint.image_3:
                image_urls.append(request.build_absolute_uri(complaint.image_3.url))
            
            return Response({
                'success': True,
                'message': 'Complaint created successfully',
                'error': None,
                'data': {
                    'complaint': {
                        'id': complaint.id,
                        'complaint_number': complaint.complaint_number,
                        'title': complaint.title,
                        'description': complaint.description,
                        'status': complaint.status,
                        'priority': complaint.priority,
                        'category': {
                            'id': category.id,
                            'name': category.name
                        },
                        'images': image_urls,
                        'created_at': complaint.created_at.isoformat()
                    }
                },
                'status_code': 201
            }, status=status.HTTP_201_CREATED)
        
        except Resident.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Resident profile not found',
                'error': {
                    'code': 'RESIDENT_NOT_FOUND',
                    'details': 'No resident profile associated with this user'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except ComplaintCategory.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Complaint category not found',
                'error': {
                    'code': 'CATEGORY_NOT_FOUND',
                    'details': 'The specified category does not exist or is inactive in your society'
                },
                'data': None,
                'status_code': 404
    
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            import traceback
            print("ERROR:", traceback.format_exc())
            return Response({
                'success': False,
                'message': 'Failed to create complaint',
                'error': {
                    'code': 'CREATION_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
class ComplaintDetailView(generics.GenericAPIView):
    """
    GET: Retrieve a complaint
    PATCH/PUT: Update a complaint (Resident only, only if pending)
    DELETE: Delete a complaint (Resident only, only if pending)
    """
    permission_classes = [IsAuthenticated]
    
    def get(self, request, *args, **kwargs):
        """Retrieve a complaint"""
        user = request.user
        complaint_id = kwargs.get('pk')
        
        try:
            if user.user_type == 'resident':
                resident = Resident.objects.get(user=user)
                complaint = Complaint.objects.get(
                    id=complaint_id,
                    resident=resident
                )
            elif user.user_type == 'society_admin':
                society_admin = SocietyAdmin.objects.get(user=user)
                complaint = Complaint.objects.get(
                    id=complaint_id,
                    society=society_admin.society
                )
            else:
                return Response({
                    'success': False,
                    'message': 'Permission denied',
                    'error': {
                        'code': 'PERMISSION_DENIED',
                        'details': 'Invalid user type'
                    },
                    'data': None,
                    'status_code': 403
                }, status=status.HTTP_403_FORBIDDEN)
            
            # Build image URLs
            image_urls = []
            if complaint.image_1:
                image_urls.append(request.build_absolute_uri(complaint.image_1.url))
            if complaint.image_2:
                image_urls.append(request.build_absolute_uri(complaint.image_2.url))
            if complaint.image_3:
                image_urls.append(request.build_absolute_uri(complaint.image_3.url))
            
            # Get comments count
            comments_count = complaint.comments.count()
            
            return Response({
                'success': True,
                'message': 'Complaint retrieved successfully',
                'error': None,
                'data': {
                    'complaint': {
                        'id': complaint.id,
                        'complaint_number': complaint.complaint_number,
                        'title': complaint.title,
                        'description': complaint.description,
                        'status': complaint.status,
                        'priority': complaint.priority,
                        'category': {
                            'id': complaint.category.id,
                            'name': complaint.category.name
                        },
                        'resident': {
                            'id': complaint.resident.id,
                            'name': complaint.resident.user.get_full_name() or complaint.resident.user.username,
                            'flat_number': complaint.resident.flat_number,
                            'tower': complaint.resident.tower
                        },
                        'images': image_urls,
                        'reviewed_by': {
                            'id': complaint.reviewed_by.id,
                            'name': complaint.reviewed_by.get_full_name() or complaint.reviewed_by.username
                        } if complaint.reviewed_by else None,
                        'reviewed_at': complaint.reviewed_at.isoformat() if complaint.reviewed_at else None,
                        'review_notes': complaint.review_notes,
                        'comments_count': comments_count,
                        'is_editable': complaint.is_editable(),
                        'can_add_comment': complaint.can_add_comment(),
                        'created_at': complaint.created_at.isoformat(),
                        'updated_at': complaint.updated_at.isoformat()
                    }
                },
                'status_code': 200
            }, status=status.HTTP_200_OK)
        
        except Resident.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Resident profile not found',
                'error': {
                    'code': 'RESIDENT_NOT_FOUND',
                    'details': 'No resident profile associated with this user'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except SocietyAdmin.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Society admin profile not found',
                'error': {
                    'code': 'SOCIETY_ADMIN_NOT_FOUND',
                    'details': 'No society admin profile associated with this user'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Complaint.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Complaint not found',
                'error': {
                    'code': 'COMPLAINT_NOT_FOUND',
                    'details': 'The specified complaint does not exist'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to retrieve complaint',
                'error': {
                    'code': 'RETRIEVAL_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    def patch(self, request, *args, **kwargs):
        """Update complaint (Resident only, only if pending)"""
        return self.update_complaint(request, partial=True, **kwargs)
    
    def put(self, request, *args, **kwargs):
        """Update complaint (Resident only, only if pending)"""
        return self.update_complaint(request, partial=False, **kwargs)
    
    def update_complaint(self, request, partial=False, **kwargs):
        user = request.user
        complaint_id = kwargs.get('pk')
        data = request.data
        
        # Only residents can update
        if user.user_type != 'resident':
            return Response({
                'success': False,
                'message': 'Only residents can update complaints',
                'error': {
                    'code': 'PERMISSION_DENIED',
                    'details': 'Only residents can update complaints'
                },
                'data': None,
                'status_code': 403
            }, status=status.HTTP_403_FORBIDDEN)
        
        try:
            resident = Resident.objects.get(user=user)
            complaint = Complaint.objects.get(
                id=complaint_id,
                resident=resident
            )
            
            # Check if editable
            if not complaint.is_editable():
                return Response({
                    'success': False,
                    'message': 'Complaint cannot be edited in current status',
                    'error': {
                        'code': 'NOT_EDITABLE',
                        'details': f'Only pending complaints can be edited. Current status: {complaint.status}'
                    },
                    'data': None,
                    'status_code': 400
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # Update fields
            if 'title' in data:
                new_title = data['title'].strip()
                if not new_title:
                    return Response({
                        'success': False,
                        'message': 'Title cannot be empty',
                        'error': {
                            'code': 'INVALID_TITLE',
                            'details': 'Complaint title cannot be empty'
                        },
                        'data': None,
                        'status_code': 400
                    }, status=status.HTTP_400_BAD_REQUEST)
                complaint.title = new_title
            
            if 'description' in data:
                new_description = data['description'].strip()
                if not new_description:
                    return Response({
                        'success': False,
                        'message': 'Description cannot be empty',
                        'error': {
                            'code': 'INVALID_DESCRIPTION',
                            'details': 'Complaint description cannot be empty'
                        },
                        'data': None,
                        'status_code': 400
                    }, status=status.HTTP_400_BAD_REQUEST)
                complaint.description = new_description
            
            if 'priority' in data:
                if data['priority'] not in ['low', 'medium', 'high', 'urgent']:
                    return Response({
                        'success': False,
                        'message': 'Invalid priority',
                        'error': {
                            'code': 'INVALID_PRIORITY',
                            'details': 'Priority must be one of: low, medium, high, urgent'
                        },
                        'data': None,
                        'status_code': 400
                    }, status=status.HTTP_400_BAD_REQUEST)
                complaint.priority = data['priority']
            
            # Handle image uploads
            if 'image_1' in request.FILES:
                complaint.image_1 = request.FILES['image_1']
            if 'image_2' in request.FILES:
                complaint.image_2 = request.FILES['image_2']
            if 'image_3' in request.FILES:
                complaint.image_3 = request.FILES['image_3']
            
            complaint.save()
            
            # Build image URLs
            image_urls = []
            if complaint.image_1:
                image_urls.append(request.build_absolute_uri(complaint.image_1.url))
            if complaint.image_2:
                image_urls.append(request.build_absolute_uri(complaint.image_2.url))
            if complaint.image_3:
                image_urls.append(request.build_absolute_uri(complaint.image_3.url))
            
            return Response({
                'success': True,
                'message': 'Complaint updated successfully',
                'error': None,
                'data': {
                    'complaint': {
                        'id': complaint.id,
                        'complaint_number': complaint.complaint_number,
                        'title': complaint.title,
                        'description': complaint.description,
                        'status': complaint.status,
                        'priority': complaint.priority,                        'images': image_urls,
                        'updated_at': complaint.updated_at.isoformat()
                    }
                },
                'status_code': 200
            }, status=status.HTTP_200_OK)
        
        except Resident.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Resident profile not found',
                'error': {
                    'code': 'RESIDENT_NOT_FOUND',
                    'details': 'No resident profile associated with this user'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Complaint.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Complaint not found',
                'error': {
                    'code': 'COMPLAINT_NOT_FOUND',
                    'details': 'The specified complaint does not exist'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to update complaint',
                'error': {
                    'code': 'UPDATE_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    def delete(self, request, *args, **kwargs):
        """Delete complaint (Resident only, only if pending)"""
        user = request.user
        complaint_id = kwargs.get('pk')
        
        # Only residents can delete
        if user.user_type != 'resident':
            return Response({
                'success': False,
                'message': 'Only residents can delete complaints',
                'error': {
                    'code': 'PERMISSION_DENIED',
                    'details': 'Only residents can delete complaints'
                },
                'data': None,
                'status_code': 403
            }, status=status.HTTP_403_FORBIDDEN)
        
        try:
            resident = Resident.objects.get(user=user)
            complaint = Complaint.objects.get(
                id=complaint_id,
                resident=resident
            )
            
            # Check if editable (can only delete if pending)
            if not complaint.is_editable():
                return Response({
                    'success': False,
                    'message': 'Complaint cannot be deleted in current status',
                    'error': {
                        'code': 'NOT_DELETABLE',
                        'details': f'Only pending complaints can be deleted. Current status: {complaint.status}'
                    },
                    'data': None,
                    'status_code': 400
                }, status=status.HTTP_400_BAD_REQUEST)
            
            complaint_number = complaint.complaint_number
            complaint.delete()
            
            return Response({
                'success': True,
                'message': 'Complaint deleted successfully',
                'error': None,
                'data': {
                    'deleted_complaint': {
                        'id': complaint_id,
                        'complaint_number': complaint_number
                    }
                },
                'status_code': 200
            }, status=status.HTTP_200_OK)
        
        except Resident.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Resident profile not found',
                'error': {
                    'code': 'RESIDENT_NOT_FOUND',
                    'details': 'No resident profile associated with this user'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Complaint.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Complaint not found',
                'error': {
                    'code': 'COMPLAINT_NOT_FOUND',
                    'details': 'The specified complaint does not exist'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to delete complaint',
                'error': {
                    'code': 'DELETE_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class ComplaintCommentDetailView(generics.GenericAPIView):
    """
    GET: Retrieve a specific comment
    PATCH/PUT: Update a comment (Owner only, only if complaint is pending)
    DELETE: Delete a comment (Owner only, only if complaint is pending)
    """
    permission_classes = [IsAuthenticated]
    
    def get(self, request, *args, **kwargs):
        """Retrieve a specific comment"""
        user = request.user
        complaint_id = kwargs.get('complaint_pk')
        comment_id = kwargs.get('comment_pk')
        
        try:
            # Verify access to complaint
            if user.user_type == 'resident':
                resident = Resident.objects.get(user=user)
                complaint = Complaint.objects.get(
                    id=complaint_id,
                    resident=resident
                )
            elif user.user_type == 'society_admin':
                society_admin = SocietyAdmin.objects.get(user=user)
                complaint = Complaint.objects.get(
                    id=complaint_id,
                    society=society_admin.society
                )
            else:
                return Response({
                    'success': False,
                    'message': 'Permission denied',
                    'error': {
                        'code': 'PERMISSION_DENIED',
                        'details': 'Invalid user type'
                    },
                    'data': None,
                    'status_code': 403
                }, status=status.HTTP_403_FORBIDDEN)
            
            # Get comment
            comment = ComplaintComment.objects.get(
                id=comment_id,
                complaint=complaint
            )
            
            return Response({
                'success': True,
                'message': 'Comment retrieved successfully',
                'error': None,
                'data': {
                    'comment': {
                        'id': comment.id,
                        'user': {
                            'id': comment.user.id,
                            'name': comment.user.get_full_name() or comment.user.username,
                            'user_type': comment.user.user_type
                        },
                        'comment': comment.comment,
                        'created_at': comment.created_at.isoformat(),
                        'updated_at': comment.updated_at.isoformat()
                    }
                },
                'status_code': 200
            }, status=status.HTTP_200_OK)
        
        except ComplaintComment.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Comment not found',
                'error': {
                    'code': 'COMMENT_NOT_FOUND',
                    'details': 'The specified comment does not exist'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Complaint.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Complaint not found',
                'error': {
                    'code': 'COMPLAINT_NOT_FOUND',
                    'details': 'The specified complaint does not exist'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to retrieve comment',
                'error': {
                    'code': 'RETRIEVAL_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    def patch(self, request, *args, **kwargs):
        """Update comment (Owner only, only if complaint is pending)"""
        return self.update_comment(request, partial=True, **kwargs)
    
    def put(self, request, *args, **kwargs):
        """Update comment (Owner only, only if complaint is pending)"""
        return self.update_comment(request, partial=False, **kwargs)
    
    def update_comment(self, request, partial=False, **kwargs):
        user = request.user
        complaint_id = kwargs.get('complaint_pk')
        comment_id = kwargs.get('comment_pk')
        data = request.data
        
        # Validate comment text
        comment_text = data.get('comment', '').strip() if 'comment' in data else None
        if comment_text is not None and not comment_text:
            return Response({
                'success': False,
                'message': 'Comment cannot be empty',
                'error': {
                    'code': 'EMPTY_COMMENT',
                    'details': 'Comment text is required'
                },
                'data': None,
                'status_code': 400
            }, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            # Verify access to complaint
            if user.user_type == 'resident':
                resident = Resident.objects.get(user=user)
                complaint = Complaint.objects.get(
                    id=complaint_id,
                    resident=resident
                )
            elif user.user_type == 'society_admin':
                society_admin = SocietyAdmin.objects.get(user=user)
                complaint = Complaint.objects.get(
                    id=complaint_id,
                    society=society_admin.society
                )
            else:
                return Response({
                    'success': False,
                    'message': 'Permission denied',
                    'error': {
                        'code': 'PERMISSION_DENIED',
                        'details': 'Invalid user type'
                    },
                    'data': None,
                    'status_code': 403
                }, status=status.HTTP_403_FORBIDDEN)
            
            # Get comment
            comment = ComplaintComment.objects.get(
                id=comment_id,
                complaint=complaint
            )
            
            # Check if comment owner
            if comment.user != user:
                return Response({
                    'success': False,
                    'message': 'Not authorized to update this comment',
                    'error': {
                        'code': 'NOT_OWNER',
                        'details': 'You can only update your own comments'
                    },
                    'data': None,
                    'status_code': 403
                }, status=status.HTTP_403_FORBIDDEN)
            
            # Check if complaint is editable
            if not complaint.can_add_comment():
                return Response({
                    'success': False,
                    'message': 'Cannot update comment in current complaint status',
                    'error': {
                        'code': 'NOT_EDITABLE',
                        'details': f'Only comments on pending complaints can be edited. Current status: {complaint.status}'
                    },
                    'data': None,
                    'status_code': 400
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # Update comment
            if comment_text is not None:
                comment.comment = comment_text
            
            comment.save()
            
            return Response({
                'success': True,
                'message': 'Comment updated successfully',
                'error': None,
                'data': {
                    'comment': {
                        'id': comment.id,
                        'user': {
                            'id': comment.user.id,
                            'name': comment.user.get_full_name() or comment.user.username,
                            'user_type': comment.user.user_type
                        },
                        'comment': comment.comment,
                        'updated_at': comment.updated_at.isoformat()
                    }
                },
                'status_code': 200
            }, status=status.HTTP_200_OK)
        
        except ComplaintComment.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Comment not found',
                'error': {
                    'code': 'COMMENT_NOT_FOUND',
                    'details': 'The specified comment does not exist'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Complaint.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Complaint not found',
                'error': {
                    'code': 'COMPLAINT_NOT_FOUND',
                    'details': 'The specified complaint does not exist'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to update comment',
                'error': {
                    'code': 'UPDATE_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    def delete(self, request, *args, **kwargs):
        """Delete comment (Owner only, only if complaint is pending)"""
        user = request.user
        complaint_id = kwargs.get('complaint_pk')
        comment_id = kwargs.get('comment_pk')
        
        try:
            # Verify access to complaint
            if user.user_type == 'resident':
                resident = Resident.objects.get(user=user)
                complaint = Complaint.objects.get(
                    id=complaint_id,
                    resident=resident
                )
            elif user.user_type == 'society_admin':
                society_admin = SocietyAdmin.objects.get(user=user)
                complaint = Complaint.objects.get(
                    id=complaint_id,
                    society=society_admin.society
                )
            else:
                return Response({
                    'success': False,
                    'message': 'Permission denied',
                    'error': {
                        'code': 'PERMISSION_DENIED',
                        'details': 'Invalid user type'
                    },
                    'data': None,
                    'status_code': 403
                }, status=status.HTTP_403_FORBIDDEN)
            
            # Get comment
            comment = ComplaintComment.objects.get(
                id=comment_id,
                complaint=complaint
            )
            
            # Check if comment owner
            if comment.user != user:
                return Response({
                    'success': False,
                    'message': 'Not authorized to delete this comment',
                    'error': {
                        'code': 'NOT_OWNER',
                        'details': 'You can only delete your own comments'
                    },
                    'data': None,
                    'status_code': 403
                }, status=status.HTTP_403_FORBIDDEN)
            
            # Check if complaint is editable
            if not complaint.can_add_comment():
                return Response({
                    'success': False,
                    'message': 'Cannot delete comment in current complaint status',
                    'error': {
                        'code': 'NOT_DELETABLE',
                        'details': f'Only comments on pending complaints can be deleted. Current status: {complaint.status}'
                    },
                    'data': None,
                    'status_code': 400
                }, status=status.HTTP_400_BAD_REQUEST)
            
            comment.delete()
            
            return Response({
                'success': True,
                'message': 'Comment deleted successfully',
                'error': None,
                'data': {
                    'deleted_comment': {
                        'id': comment_id,
                        'complaint_id': complaint_id
                    }
                },
                'status_code': 200
            }, status=status.HTTP_200_OK)
        
        except ComplaintComment.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Comment not found',
                'error': {
                    'code': 'COMMENT_NOT_FOUND',
                    'details': 'The specified comment does not exist'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Complaint.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Complaint not found',
                'error': {
                    'code': 'COMPLAINT_NOT_FOUND',
                    'details': 'The specified complaint does not exist'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to delete comment',
                'error': {
                    'code': 'DELETE_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to retrieve complaint',
                'error': {
                    'code': 'RETRIEVAL_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    
class ComplaintCommentListCreateView(generics.GenericAPIView):
    """
    GET: Get all comments on a complaint
    POST: Add a comment (Resident and Society Admin, only if pending)
    """
    permission_classes = [IsAuthenticated]
    
    def get(self, request, *args, **kwargs):
        """Get all comments on a complaint"""
        user = request.user
        complaint_id = kwargs.get('complaint_pk')
        
        try:
            # Verify access to complaint
            if user.user_type == 'resident':
                resident = Resident.objects.get(user=user)
                complaint = Complaint.objects.get(
                    id=complaint_id,
                    resident=resident
                )
            elif user.user_type == 'society_admin':
                society_admin = SocietyAdmin.objects.get(user=user)
                complaint = Complaint.objects.get(
                    id=complaint_id,
                    society=society_admin.society
                )
            else:
                return Response({
                    'success': False,
                    'message': 'Permission denied',
                    'error': {
                        'code': 'PERMISSION_DENIED',
                        'details': 'Invalid user type'
                    },
                    'data': None,
                    'status_code': 403
                }, status=status.HTTP_403_FORBIDDEN)
            
            # Get comments
            comments = complaint.comments.select_related('user').order_by('created_at')
            
            comments_data = []
            for comment in comments:
                comments_data.append({
                    'id': comment.id,
                    'user': {
                        'id': comment.user.id,
                        'name': comment.user.get_full_name() or comment.user.username,
                        'user_type': comment.user.user_type
                    },
                    'comment': comment.comment,
                    'created_at': comment.created_at.isoformat(),
                    'updated_at': comment.updated_at.isoformat()
                })
            
            return Response({
                'success': True,
                'message': f'Retrieved {len(comments_data)} comment(s)',
                'error': None,
                'data': {
                    'complaint_number': complaint.complaint_number,
                    'total_comments': len(comments_data),
                    'comments': comments_data
                },
                'status_code': 200
            }, status=status.HTTP_200_OK)
        
        except Resident.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Resident profile not found',
                'error': {
                    'code': 'RESIDENT_NOT_FOUND',
                    'details': 'No resident profile associated with this user'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except SocietyAdmin.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Society admin profile not found',
                'error': {
                    'code': 'SOCIETY_ADMIN_NOT_FOUND',
                    'details': 'No society admin profile associated with this user'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Complaint.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Complaint not found',
                'error': {
                    'code': 'COMPLAINT_NOT_FOUND',
                    'details': 'The specified complaint does not exist'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to retrieve comments',
                'error': {
                    'code': 'RETRIEVAL_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    def post(self, request, *args, **kwargs):
        """Add a comment (Resident and Society Admin, only if pending)"""
        print("Called")
        user = request.user
        complaint_id = kwargs.get('complaint_pk')
        data = request.data
        print("complaint", complaint_id)
        
        # Only residents and society admin can add comments
        if user.user_type not in ['resident', 'society_admin']:
            return Response({
                'success': False,
                'message': 'Only residents and society admin can add comments',
                'error': {
                    'code': 'PERMISSION_DENIED',
                    'details': 'Only residents and society admin can add comments'
                },
                'data': None,
                'status_code': 403
            }, status=status.HTTP_403_FORBIDDEN)
        
        # Validate comment
        comment_text = data.get('comment', '').strip()
        if not comment_text:
            return Response({
                'success': False,
                'message': 'Comment cannot be empty',
                'error': {
                    'code': 'EMPTY_COMMENT',
                    'details': 'Comment text is required'
                },
                'data': None,
                'status_code': 400
            }, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            # Verify access and check if editable
            print("user tupe", user.user_type)
            if user.user_type == 'resident':
                resident = Resident.objects.get(user=user)
                complaint = Complaint.objects.get(
                    id=complaint_id,
                    resident=resident
                )
            elif user.user_type == 'society_admin':
                society_admin = SocietyAdmin.objects.get(user=user)
                print("society_admin", society_admin.society)
                print("id", complaint_id)
                complaint = Complaint.objects.get(
                    id=complaint_id,
                    society=society_admin.society
                )
                print("complaint", complaint)
            
            # Check if can add comment
            if not complaint.can_add_comment():
                return Response({
                    'success': False,
                    'message': 'Cannot add comment in current status',
                    'error': {
                        'code': 'NOT_COMMENTABLE',
                        'details': f'Only pending complaints can have comments added. Current status: {complaint.status}'
                    },
                    'data': None,
                    'status_code': 400
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # Create comment
            comment = ComplaintComment.objects.create(
                complaint=complaint,
                user=user,
                comment=comment_text
            )
            
            return Response({
                'success': True,
                'message': 'Comment added successfully',
                'error': None,
                'data': {
                    'comment': {
                        'id': comment.id,
                        'complaint_number': complaint.complaint_number,
                        'user': {
                            'id': user.id,
                            'name': user.get_full_name() or user.username,
                            'user_type': user.user_type
                        },
                        'comment': comment.comment,
                        'created_at': comment.created_at.isoformat()
                    }
                },
                'status_code': 201
            }, status=status.HTTP_201_CREATED)
        
        except Resident.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Resident profile not found',
                'error': {
                    'code': 'RESIDENT_NOT_FOUND',
                    'details': 'No resident profile associated with this user'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except SocietyAdmin.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Society admin profile not found',
                'error': {
                    'code': 'SOCIETY_ADMIN_NOT_FOUND',
                    'details': 'No society admin profile associated with this user'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Complaint.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Complaint not found',
                'error': {
                    'code': 'COMPLAINT_NOT_FOUND',
                    'details': 'The specified complaint does not exist'
                },
                'data': None,
                'status_code': 404
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({
                'success': False,
                'message': 'Failed to add comment',
                'error': {
                    'code': 'COMMENT_FAILED',
                    'details': str(e)
                },
                'data': None,
                'status_code': 500
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def vendor_pending_requests(request):
    """
    Get all service requests for a vendor (excluding rejected)
    
    GET /api/vendor/pending-requests/
    
    Query Params:
    - vendor_id: Required (if user is app_admin), optional otherwise
    - status: Filter by service request status (comma-separated for multiple)
    - priority: Filter by service request priority (comma-separated for multiple)
    - date: Filter by specific date (YYYY-MM-DD)
    - start_date: Filter requests from this date onwards (YYYY-MM-DD)
    - end_date: Filter requests until this date (YYYY-MM-DD)
    - limit: Limit number of results
    
    Permissions:
    - app_admin: Can view any vendor's requests
    - vendor: Can only view their own requests
    - Others: Permission denied
    
    Response: List of service requests (excludes 'rejected' status by default)
    """
    user = request.user
    
    # Check user type permission
    if user.user_type not in ['app_admin', 'vendor']:
        return Response({
            'error': 'Permission denied. Only app admins and vendors can access this endpoint.'
        }, status=status.HTTP_403_FORBIDDEN)
    
    try:
        # Determine vendor
        if user.user_type == 'app_admin':
            vendor_id = request.query_params.get('vendor_id')
            if not vendor_id:
                return Response({'error': 'vendor_id required'}, status=status.HTTP_400_BAD_REQUEST)
            vendor = Vendor.objects.get(id=vendor_id)
        elif user.user_type == 'vendor':
            try:
                vendor = Vendor.objects.get(user=user)
            except Vendor.DoesNotExist:
                return Response({
                    'error': 'Vendor profile not found for this user'
                }, status=status.HTTP_404_NOT_FOUND)
        else:
            return Response({
                'error': 'Invalid user type'
            }, status=status.HTTP_403_FORBIDDEN)
    
    except Vendor.DoesNotExist:
        return Response({'error': 'Vendor not found'}, status=status.HTTP_404_NOT_FOUND)
    
    # Get query parameters
    status_filter = request.query_params.get('status', None)
    priority_filter = request.query_params.get('priority', None)
    date_filter = request.query_params.get('date', None)
    start_date = request.query_params.get('start_date', None)
    end_date = request.query_params.get('end_date', None)
    limit = request.query_params.get('limit', None)
    
    # Get service IDs that this vendor provides
    vendor_service_ids = VendorService.objects.filter(
        vendor=vendor,
        is_available=True
    ).values_list('service_id', flat=True)
    
    # Base query - get all service requests for services this vendor provides
    # Exclude rejected status by default
    service_requests_query = ServiceRequest.objects.filter(
        service_id__in=vendor_service_ids
    ).exclude(
        status='rejected'
    ).select_related(
        'resident__user',
        'service',
        'service__category',
        'society',
        'assigned_vendor',
        'assigned_vendor__user'
    ).prefetch_related(
        'booking'
    )
    
    # Apply status filter if provided
    if status_filter:
        status_list = [s.strip() for s in status_filter.split(',')]
        service_requests_query = service_requests_query.filter(status__in=status_list)
    
    # Apply priority filter if provided
    if priority_filter:
        priority_list = [p.strip() for p in priority_filter.split(',')]
        service_requests_query = service_requests_query.filter(priority__in=priority_list)
    
    # Apply date filters
    if date_filter:
        # Filter by specific date
        try:
            from datetime import datetime
            filter_date = datetime.strptime(date_filter, '%Y-%m-%d').date()
            service_requests_query = service_requests_query.filter(created_at__date=filter_date)
        except ValueError:
            return Response({
                'error': 'Invalid date format. Use YYYY-MM-DD'
            }, status=status.HTTP_400_BAD_REQUEST)
    else:
        # Apply date range filters
        if start_date:
            try:
                from datetime import datetime
                start_dt = datetime.strptime(start_date, '%Y-%m-%d').date()
                service_requests_query = service_requests_query.filter(created_at__date__gte=start_dt)
            except ValueError:
                return Response({
                    'error': 'Invalid start_date format. Use YYYY-MM-DD'
                }, status=status.HTTP_400_BAD_REQUEST)
        
        if end_date:
            try:
                from datetime import datetime
                end_dt = datetime.strptime(end_date, '%Y-%m-%d').date()
                service_requests_query = service_requests_query.filter(created_at__date__lte=end_dt)
            except ValueError:
                return Response({
                    'error': 'Invalid end_date format. Use YYYY-MM-DD'
                }, status=status.HTTP_400_BAD_REQUEST)
    
    # Order by created_at
    service_requests_query = service_requests_query.order_by('-created_at')
    
    # Apply limit if provided
    if limit:
        try:
            limit = int(limit)
            service_requests_query = service_requests_query[:limit]
        except ValueError:
            pass
    
    # Count total requests (excluding rejected)
    total_count = ServiceRequest.objects.filter(
        service_id__in=vendor_service_ids
    ).exclude(
        status='rejected'
    ).count()
    pending_request = ServiceRequest.objects.filter(service_id__in=vendor_service_ids, status="pending").count()
    completed_request = ServiceRequest.objects.filter(service_id__in=vendor_service_ids, status="completed").count()
    assigned_request = ServiceRequest.objects.filter(service_id__in=vendor_service_ids, status="assigned").count()
    
    # Build service requests data
    requests_data = []
    for sr in service_requests_query:
        # Service Request details
        request_item = {
            'id': sr.id,
            'request_number': sr.request_number,
            'description': sr.description,
            'priority': sr.priority,
            'special_instructions': sr.special_instructions,
            'status': sr.status,
            'booking_status': sr.booking_status,
            'preferred_date': str(sr.preferred_date) if sr.preferred_date else None,
            'preferred_time_slot': sr.preferred_time_slot,
            'scheduled_date': str(sr.scheduled_date) if sr.scheduled_date else None,
            'scheduled_time': str(sr.scheduled_time) if sr.scheduled_time else None,
            'created_at': sr.created_at.isoformat(),
            'updated_at': sr.updated_at.isoformat(),
        }
        
        # Service details
        request_item['service'] = {
            'id': sr.service.id,
            'name': sr.service.name,
            'sku': sr.service.sku,
            'category': sr.service.category.name,
            'description': sr.service.description,
            'pricing_type': sr.service.pricing_type,
            'price': str(sr.service.price) if sr.service.price else None,
        }
        
        # Resident details
        request_item['resident'] = {
            'id': sr.resident.id,
            'name': sr.resident.user.get_full_name() or sr.resident.user.username,
            'flat_number': sr.resident.flat_number,
            'tower': sr.resident.tower,
            'floor': sr.resident.floor,
            'phone': sr.resident.user.phone_number,
            'email': sr.resident.user.email,
        }
        
        # Society details
        request_item['society'] = {
            'id': sr.society.id,
            'name': sr.society.name,
            'address': sr.society.address,
            'city': sr.society.city,
            'state': sr.society.state,
            'pincode': sr.society.pincode,
        }
        
        # Assigned vendor details (if any)
        if sr.assigned_vendor:
            request_item['assigned_vendor'] = {
                'id': sr.assigned_vendor.id,
                'name': sr.assigned_vendor.user.get_full_name() or sr.assigned_vendor.user.username,
                'phone': sr.assigned_vendor.user.phone_number,
                'email': sr.assigned_vendor.user.email,
            }
        else:
            request_item['assigned_vendor'] = None
        
        # Booking details (if any)
        try:
            booking = sr.booking
            request_item['booking'] = {
                'id': booking.id,
                'booking_number': booking.booking_number,
                'booking_date': str(booking.booking_date) if booking.booking_date else None,
                'booking_time': str(booking.booking_time) if booking.booking_time else None,
                'duration_minutes': booking.duration_minutes,
                'status': booking.status,
                'vendor_response_notes': booking.vendor_response_notes,
                'created_at': booking.created_at.isoformat(),
                'updated_at': booking.updated_at.isoformat(),
            }
        except ServiceBooking.DoesNotExist:
            request_item['booking'] = None
        
        # Images
        request_item['images'] = []
        if sr.image_1:
            request_item['images'].append(request.build_absolute_uri(sr.image_1.url))
        if sr.image_2:
            request_item['images'].append(request.build_absolute_uri(sr.image_2.url))
        if sr.image_3:
            request_item['images'].append(request.build_absolute_uri(sr.image_3.url))
        
        requests_data.append(request_item)
    
    return Response({
        'success': True,
        'data': {
            'vendor': {
                'id': vendor.id,
                'name': vendor.user.get_full_name() or vendor.user.username,
                'email': vendor.user.email,
                'phone': getattr(vendor.user, 'phone_number', None),
            },
            'stats': {
                'total_requests': total_count,
                'filtered_count': len(requests_data),
                'pending_request': pending_request,
                'assigned_request': assigned_request,
                'completed_request': completed_request
            },
            'service_requests': requests_data
        }
    }, status=status.HTTP_200_OK)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def vendor_respond_to_booking(request):
    """
    Vendor approves or rejects a booking request
    
    POST /api/vendor/respond-booking/
    
    Body:
    {
        "booking_id": 123,
        "action": "approve" or "reject",
        "response_notes": "Optional notes"
    }
    
    Permissions:
    - app_admin: Can respond to any booking
    - vendor: Can only respond to their own bookings
    - Others: Permission denied
    """
    user = request.user
    data = request.data
    
    # Check user type permission
    if user.user_type not in ['app_admin', 'vendor']:
        return Response({
            'error': 'Permission denied. Only app admins and vendors can respond to bookings.'
        }, status=status.HTTP_403_FORBIDDEN)
    
    booking_id = data.get('booking_id')
    action = data.get('action')
    response_notes = data.get('response_notes', '')
    
    
    if not booking_id or not action:
        return Response({
            'error': 'booking_id and action are required'
        }, status=status.HTTP_400_BAD_REQUEST)
    
    if action not in ['approve', 'reject']:
        return Response({
            'error': 'action must be "approve" or "reject"'
        }, status=status.HTTP_400_BAD_REQUEST)
    
    try:
        booking = ServiceBooking.objects.select_related(
            'service_request', 'resident'
        ).get(id=booking_id)
        
        # Verify vendor ownership (if not app_admin)
        if user.user_type == 'vendor':
            try:
                vendor = Vendor.objects.get(user=user)
            except Vendor.DoesNotExist:
                return Response({
                    'error': 'Vendor profile not found for this user'
                }, status=status.HTTP_404_NOT_FOUND)
            
            vendors = VendorNotification.objects.filter(
                booking_id=booking_id).values_list('vendor', flat=True)
            if vendor.id not in vendors:
                return Response({
                    'error': 'Not authorized to respond to this booking'
                }, status=status.HTTP_403_FORBIDDEN)
        
        # Check if already responded
        if booking.status != 'pending':
            return Response({
                'error': f'Booking already {booking.status}'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        with transaction.atomic():
            if action == 'approve':
                booking.status = 'approved'
                booking.vendor = vendor
                booking.vendor_response_at = timezone.now()
                booking.vendor_response_notes = response_notes
                booking.save()
                
                # Update service request
                sr = booking.service_request
                sr.assigned_vendor = booking.vendor
                sr.assigned_by = user
                sr.assigned_at = timezone.now()
                sr.status = 'assigned'
                sr.booking_status = 'approved'
                sr.save()
                
                # Cancel all other pending bookings for this service request
                ServiceBooking.objects.filter(
                    service_request=sr
                ).exclude(
                    id=booking.id
                ).update(
                    status='cancelled',
                    cancelled_at=timezone.now(),
                    cancellation_reason='Another vendor was selected'
                )
                
                # Update vendor availability (mark slot as booked)
                # This creates an unavailability record for this specific time
                VendorAvailability.objects.create(
                    vendor=vendor,
                    start_date=booking.booking_date,
                    end_date=booking.booking_date,
                    start_time=booking.booking_time,
                    end_time=(
                        datetime.combine(datetime.today(), booking.booking_time) + 
                        timedelta(minutes=booking.duration_minutes)
                    ).time(),
                    days_of_week=booking.booking_date.strftime('%A'),
                    is_available=False,
                    reason=f'Booked - {sr.request_number}'
                )
                
                message = 'Booking approved successfully'
                
            else:  # reject
                booking.status = 'rejected'
                booking.vendor_response_at = timezone.now()
                booking.vendor_response_notes = response_notes
                booking.save()
                
                # Check if any other vendors still pending
                other_pending = ServiceBooking.objects.filter(
                    service_request=booking.service_request,
                    status='pending'
                ).exists()
                
                if not other_pending:
                    # All vendors rejected, update service request
                    sr = booking.service_request
                    sr.status = 'rejected'
                    sr.booking_status = 'rejected'
                    sr.save()
                
                message = 'Booking rejected'
            
            # Mark notification as read
            VendorNotification.objects.filter(
                booking=booking,
                is_read=False
            ).update(
                is_read=True,
                read_at=timezone.now()
            )
            
            return Response({
                'success': True,
                'message': message,
                'booking': {
                    'id': booking.id,
                    'booking_number': booking.booking_number,
                    'status': booking.status,
                    'response_notes': booking.vendor_response_notes
                }
            })
    
    except ServiceBooking.DoesNotExist:
        return Response({'error': 'Booking not found'}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({
            'error': f'Failed to process response: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def complete_or_cancel_booking(request):
    """
    Start, Complete or Cancel a booking
    
    POST /api/booking/complete-or-cancel/
    
    Body:
    {
        "booking_id": 123,
        "action": "start" or "complete" or "cancel",
        "completion_notes": "Optional notes for completion",
        "cancellation_reason": "Optional reason for cancellation"
    }
    
    Actions:
    - start: Vendor marks service as started (changes status to in_progress)
    - complete: Vendor/App Admin marks service as completed
    - cancel: Cancel booking (various user types with different permissions)
    
    Permissions:
    - app_admin: Can start/complete/cancel any booking
    - vendor: Can start/complete/cancel their own bookings
    - society_admin: Can cancel bookings in their society
    - resident: Can cancel their own bookings
    """
    from .models import BookingHistory
    
    user = request.user
    data = request.data
    
    booking_id = data.get('booking_id')
    action = data.get('action')
    
    # Validation
    if not booking_id or not action:
        return Response({
            'error': 'booking_id and action are required'
        }, status=status.HTTP_400_BAD_REQUEST)
    
    if action not in ['start', 'complete', 'cancel']:
        return Response({
            'error': 'action must be "start", "complete" or "cancel"'
        }, status=status.HTTP_400_BAD_REQUEST)
    
    try:
        booking = ServiceBooking.objects.select_related(
            'service_request', 'resident__user', 'vendor', 'society', 'service'
        ).get(id=booking_id)
        
        # Permission checks based on user type and action
        if user.user_type == 'app_admin':
            # App admin can do anything
            pass
        elif user.user_type == 'vendor':
            # Vendor can start/complete/cancel their own bookings
            try:
                vendor = Vendor.objects.get(user=user)
                if booking.vendor != vendor:
                    return Response({
                        'error': 'Not authorized to modify this booking'
                    }, status=status.HTTP_403_FORBIDDEN)
            except Vendor.DoesNotExist:
                return Response({
                    'error': 'Vendor profile not found for this user'
                }, status=status.HTTP_404_NOT_FOUND)
        elif user.user_type == 'society_admin':
            # Society admin can only cancel bookings in their society
            from .models import SocietyAdmin
            try:
                society_admin = SocietyAdmin.objects.get(user=user)
                if booking.society != society_admin.society:
                    return Response({
                        'error': 'Not authorized to modify bookings outside your society'
                    }, status=status.HTTP_403_FORBIDDEN)
                if action in ['start', 'complete']:
                    return Response({
                        'error': 'Society admins can only cancel bookings'
                    }, status=status.HTTP_403_FORBIDDEN)
            except SocietyAdmin.DoesNotExist:
                return Response({
                    'error': 'Society admin profile not found'
                }, status=status.HTTP_404_NOT_FOUND)
        elif user.user_type == 'resident':
            # Resident can only cancel their own bookings
            try:
                resident = Resident.objects.get(user=user)
                if booking.resident != resident:
                    return Response({
                        'error': 'Not authorized to modify this booking'
                    }, status=status.HTTP_403_FORBIDDEN)
                if action in ['start', 'complete']:
                    return Response({
                        'error': 'Residents can only cancel bookings'
                    }, status=status.HTTP_403_FORBIDDEN)
            except Resident.DoesNotExist:
                return Response({
                    'error': 'Resident profile not found'
                }, status=status.HTTP_404_NOT_FOUND)
        else:
            return Response({
                'error': 'Permission denied'
            }, status=status.HTTP_403_FORBIDDEN)
        
        # Status validation based on action
        if action == 'start':
            if booking.status not in ['approved', 'pending']:
                return Response({
                    'error': f'Cannot start booking with status: {booking.status}'
                }, status=status.HTTP_400_BAD_REQUEST)
        elif action == 'complete':
            if booking.status not in ['in_progress', 'approved']:
                return Response({
                    'error': f'Cannot complete booking with status: {booking.status}. Please start the service first.'
                }, status=status.HTTP_400_BAD_REQUEST)
        elif action == 'cancel':
            if booking.status in ['completed', 'cancelled']:
                return Response({
                    'error': f'Cannot cancel booking with status: {booking.status}'
                }, status=status.HTTP_400_BAD_REQUEST)
        
        # Perform action
        with transaction.atomic():
            sr = booking.service_request
            
            if action == 'start':
                # Start service
                booking.status = 'in_progress'
                booking.service_started_at = timezone.now()
                booking.save()
                
                # Update service request
                sr.status = 'in_progress'
                sr.booking_status = 'in_progress'
                sr.save()
                
                return Response({
                    'success': True,
                    'message': 'Service started successfully',
                    'booking_number': booking.booking_number,
                    'status': 'in_progress',
                    'started_at': booking.service_started_at
                })
            
            elif action == 'complete':
                # Complete service
                booking.status = 'completed'
                booking.service_completed_at = timezone.now()
                
                # If not started, mark start time as well
                if not booking.service_started_at:
                    booking.service_started_at = booking.service_completed_at
                
                booking.save()
                
                # Update service request
                sr.status = 'completed'
                sr.booking_status = 'completed'
                sr.completed_at = timezone.now()
                sr.completion_notes = data.get('completion_notes', '')
                sr.save()
                
                final_status = 'completed'
                
                # Move to history
                BookingHistory.objects.create(
                    booking_number=booking.booking_number,
                    resident=booking.resident,
                    society=booking.society,
                    service=booking.service,
                    vendor=booking.vendor,
                    resident_name=booking.resident.user.get_full_name() or booking.resident.user.username,
                    society_name=booking.society.name,
                    service_name=booking.service.name,
                    vendor_name=booking.vendor.user.get_full_name() or booking.vendor.user.username,
                    booking_date=booking.booking_date,
                    booking_time=booking.booking_time,
                    duration_minutes=booking.duration_minutes,
                    final_status=final_status,
                    booking_created_at=booking.created_at,
                    vendor_response_at=booking.vendor_response_at,
                    service_started_at=booking.service_started_at,
                    service_completed_at=booking.service_completed_at,
                    cancelled_at=None,
                    vendor_response_notes=booking.vendor_response_notes,
                    cancellation_reason='',
                    archived_by=user
                )
                
                # Delete the active booking
                booking.delete()
                
                return Response({
                    'success': True,
                    'message': 'Service completed and moved to history',
                    'booking_number': booking.booking_number,
                    'final_status': final_status
                })
            
            else:  # cancel
                # Update booking
                booking.status = 'cancelled'
                booking.cancelled_at = timezone.now()
                booking.cancelled_by = user
                booking.cancellation_reason = data.get('cancellation_reason', '')
                booking.save()
                
                # Update service request
                sr.status = 'cancelled'
                sr.booking_status = 'cancelled'
                sr.cancelled_by = user
                sr.cancelled_at = timezone.now()
                sr.cancellation_reason = data.get('cancellation_reason', '')
                sr.save()
                
                # Remove vendor availability block if exists
                from .models import VendorAvailability
                VendorAvailability.objects.filter(
                    vendor=booking.vendor,
                    start_date=booking.booking_date,
                    start_time=booking.booking_time,
                    reason__icontains=sr.request_number
                ).delete()
                
                final_status = 'cancelled'
                
                # Move to history
                BookingHistory.objects.create(
                    booking_number=booking.booking_number,
                    resident=booking.resident,
                    society=booking.society,
                    service=booking.service,
                    vendor=booking.vendor,
                    resident_name=booking.resident.user.get_full_name() or booking.resident.user.username,
                    society_name=booking.society.name,
                    service_name=booking.service.name,
                    vendor_name=booking.vendor.user.get_full_name() or booking.vendor.user.username if booking.vendor else 'N/A',
                    booking_date=booking.booking_date,
                    booking_time=booking.booking_time,
                    duration_minutes=booking.duration_minutes,
                    final_status=final_status,
                    booking_created_at=booking.created_at,
                    vendor_response_at=booking.vendor_response_at,
                    service_started_at=booking.service_started_at,
                    service_completed_at=None,
                    cancelled_at=booking.cancelled_at,
                    vendor_response_notes=booking.vendor_response_notes,
                    cancellation_reason=booking.cancellation_reason,
                    archived_by=user
                )
                
                # Delete the active booking
                booking.delete()
                
                return Response({
                    'success': True,
                    'message': f'Booking {final_status} and moved to history',
                    'booking_number': booking.booking_number,
                    'final_status': final_status
                })
    
    except ServiceBooking.DoesNotExist:
        return Response({
            'error': 'Booking not found'
        }, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({
            'error': f'Failed to process: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
def get_user_society(user):
    """Get society for the current user"""
    if user.user_type == 'society_admin':
        try:
            return SocietyAdmin.objects.get(user=user).society
        except SocietyAdmin.DoesNotExist:
            return None
    elif user.user_type == 'resident':
        try:
            return user.resident.society
        except Resident.DoesNotExist:
            return None
    return None

# =================== NOTICE MANAGEMENT VIEWS ====================
class NoticeCategoryViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Notice Categoriesd
    - App Admin: Full CRUD for all societies
    - Society Admin: Full CRUD for their society only
    - Residents: Read-only access to their society's categories
    """
    queryset = NoticeCategory.objects.all()
    serializer_class = NoticeCategorySerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['society', 'is_active']
    search_fields = ['name']
    ordering_fields = ['name', 'created_at']
    ordering = ['name']
    
    def get_queryset(self):
        """Filter categories based on user type"""
        user = self.request.user
        queryset = NoticeCategory.objects.select_related('society', 'created_by')
        
        if user.user_type == 'app_admin':
            # App admin can see all categories
            return queryset
        
        elif user.user_type == 'society_admin':
            # Society admin can only see their society's categories
            if hasattr(user, 'societyadmin'):
                return queryset.filter(society=user.society_admin.society)
            return queryset.none()
        
        elif user.user_type == 'resident':
            # Residents can only see their society's active categories
            if hasattr(user, 'resident'):
                return queryset.filter(
                    society=user.resident.society,
                    is_active=True
                )
            return queryset.none()
        
        return queryset.none()
    
    def perform_create(self, serializer):
        """Create category with appropriate society"""
        user = self.request.user
        if self.request and self.request.user.user_type not in ['society_admin', 'app_admin']:
            raise serializers.ValidationError("Only society admins and app admins can craete notice category")
        
        if user.user_type == 'society_admin':
            
            # Auto-set society for society admin
            if hasattr(user, 'societyadmin'):
                serializer.save(
                    created_by=user,
                    society=user.society_admin.society
                )
        else:
            # App admin can specify society
            serializer.save(created_by=user)
    
    def perform_update(self, serializer):
        """Update category with permission check"""
        user = self.request.user
        instance = self.get_object()
        if self.request and self.request.user.user_type not in ['society_admin', 'app_admin']:
            raise serializers.ValidationError("Only society admins and app admins can update notice category")
        
        if user.user_type == 'society_admin':
            if not hasattr(user, 'societyadmin'):
                raise PermissionError("User is not a society admin")
            if user.societyadmin.society != instance.society:
                raise PermissionError("You can only update categories in your society")
        
        serializer.save()
    
    def destroy(self, request, *args, **kwargs):
        """
        Handle category deletion with proper checks
        - Default: Soft delete (mark as inactive)
        - With ?hard_delete=true: Attempt hard delete with proper error handling
        """
        instance = self.get_object()
        user = request.user
        
        # Permission check for society admin
        if request and request.user.user_type not in ['society_admin', 'app_admin']:
            raise serializers.ValidationError("Only society admins and app admins can delete notice category")
        if user.user_type == 'society_admin':
            if not hasattr(user, 'societyadmin'):
                return Response(
                    {'error': 'User is not a society admin'},
                    status=status.HTTP_403_FORBIDDEN
                )
            if user.societyadmin.society != instance.society:
                return Response(
                    {'error': 'You can only delete categories in your society'},
                    status=status.HTTP_403_FORBIDDEN
                )
        
        # Check if hard delete is requested
        hard_delete = request.query_params.get('hard_delete', '').lower() == 'true'
        
        if hard_delete:
            # Check if category has associated notices
            notice_count = instance.notices.count()
            
            if notice_count > 0:
                return Response({
                    'error': 'Cannot delete category',
                    'message': f'This category has {notice_count} associated notice(s). Please reassign or delete those notices first, or use soft delete.',
                    'notice_count': notice_count,
                    'associated_notices': list(instance.notices.values('id', 'notice_number', 'title')[:10]),  # Show first 10
                    'suggestion': 'Remove the ?hard_delete=true parameter to soft delete (mark as inactive) instead.'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # No associated notices, safe to hard delete
            instance.delete()
            return Response({
                'status': 'success',
                'message': 'Category permanently deleted'
            }, status=status.HTTP_204_NO_CONTENT)
        else:
            # Soft delete - mark as inactive
            instance.is_active = False
            instance.save(update_fields=['is_active'])
            return Response({
                'status': 'success',
                'message': 'Category marked as inactive',
                'note': 'The category is now hidden but can be reactivated later. Use ?hard_delete=true to permanently delete (only if no notices exist).'
            }, status=status.HTTP_200_OK)
    
    @action(detail=True, methods=['post'])
    def activate(self, request, pk=None):
        """Reactivate a soft-deleted category"""
        instance = self.get_object()
        user = request.user
        
        # Permission check
        if user.user_type == 'society_admin':
            if not hasattr(user, 'societyadmin'):
                return Response(
                    {'error': 'User is not a society admin',
                     'status_code': 403},
                    status=status.HTTP_403_FORBIDDEN
                )
            if user.societyadmin.society != instance.society:
                return Response(
                    {'error': 'You can only activate categories in your society',
                     'status_code': 403},
                    status=status.HTTP_403_FORBIDDEN
                )
        
        if instance.is_active:
            return Response({
                'message': 'Category is already active',
                'status_code' : 200
            }, status=status.HTTP_200_OK)
        
        instance.is_active = True
        instance.save(update_fields=['is_active'])
        
        return Response({
            'status': 'success',
            'message': 'Category activated successfully',
            'status_code' : 200
        }, status=status.HTTP_200_OK)
    
    @action(detail=True, methods=['get'])
    def notices(self, request, pk=None):
        """Get all notices in this category"""
        instance = self.get_object()
        
        notices = instance.notices.select_related('society', 'created_by')
        
        # Apply filters based on user type
        if request.user.user_type == 'resident':
            # Residents only see active notices
            today = timezone.now().date()
            notices = notices.filter(
                is_published=True,
                publish_date__lte=today,
                expiry_date__gte=today
            )
        
        # Pagination
        page = self.paginate_queryset(notices)
        if page is not None:
            from .serializers import NoticeListSerializer
            serializer = NoticeListSerializer(page, many=True, context={'request': request})
            return self.get_paginated_response(serializer.data)
        
        from .serializers import NoticeListSerializer
        serializer = NoticeListSerializer(notices, many=True, context={'request': request})
        return Response(serializer.data)


class NoticeViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Notices
    - App Admin: Full CRUD for all societies
    - Society Admin: Full CRUD for their society only
    - Residents: Read-only, only active/non-expired notices in their society
    """
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['society', 'category', 'priority', 'is_published', 'is_pinned']
    search_fields = ['title', 'content', 'notice_number']
    ordering_fields = ['publish_date', 'created_at', 'view_count', 'expiry_date']
    ordering = ['-is_pinned', '-publish_date']
    
    def get_serializer_class(self):
        """Return appropriate serializer based on action"""
        if self.action == 'list':
            return NoticeListSerializer
        elif self.action in ['create', 'update', 'partial_update']:
            return NoticeCreateUpdateSerializer
        return NoticeDetailSerializer
    
    def get_queryset(self):
        """Filter notices based on user type and permissions"""
        user = self.request.user
        queryset = Notice.objects.select_related(
            'society', 'category', 'created_by'
        ).prefetch_related('notice_views', 'reactions')
        
        if user.user_type == 'app_admin':
            # App admin can see all notices
            return queryset
        
        elif user.user_type == 'society_admin':
            # Society admin can see all notices in their society
            if hasattr(user, 'societyadmin'):
                return queryset.filter(society=user.society_admin.society)
            return queryset.none()
        
        elif user.user_type == 'resident':
            # Residents can only see published, active notices in their society
            if hasattr(user, 'resident'):
                today = timezone.now().date()
                
                return queryset.filter(
                    society=user.resident.society,
                    is_published=True,
                    publish_date__lte=today,
                    expiry_date__gte=today
                )
            
            return queryset.none()
        
        return queryset.none()
    
    def retrieve(self, request, *args, **kwargs):
        """Override retrieve to track views for residents"""
        instance = self.get_object()
        
        # Track view for residents
        if request.user.user_type == 'resident' and hasattr(request.user, 'resident'):
            notice_view, created = NoticeView.objects.get_or_create(
                notice=instance,
                resident=request.user.resident
            )
            # Increment view count
            if created:
                instance.increment_view_count()
        
        serializer = self.get_serializer(instance)
        return Response(serializer.data)
    
    def perform_create(self, serializer):
        """Create notice with appropriate society"""
        user = self.request.user
        
        # Society is already validated and set in serializer's validate method
        # Just save with created_by
        serializer.save(created_by=user)
    
    def perform_update(self, serializer):
        """Update notice with permission check"""
        user = self.request.user
        instance = self.get_object()
        
        if user.user_type == 'society_admin':
            if not hasattr(user, 'societyadmin'):
                raise PermissionError("User is not a society admin")
            if user.societyadmin.society != instance.society:
                raise PermissionError("You can only update notices in your society")
        
        serializer.save()
    
    def perform_destroy(self, instance):
        """Check permissions before deletion"""
        user = self.request.user
        if self.request and self.request.user.user_type not in ['society_admin', 'app_admin']:
            raise serializers.ValidationError("Only society admins and app admins can delete notice")
        
        if user.user_type == 'society_admin':
            if not hasattr(user, 'societyadmin'):
                raise PermissionError("User is not a society admin")
            if user.societyadmin.society != instance.society:
                raise PermissionError("You can only delete notices in your society")
        
        instance.delete()
    
    @action(detail=False, methods=['get'])
    def active(self, request):
        """Get only active notices (published and not expired)"""
        today = timezone.now().date()
        queryset = self.filter_queryset(self.get_queryset()).filter(
            is_published=True,
            publish_date__lte=today,
            expiry_date__gte=today
        )
        
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def pinned(self, request):
        """Get pinned notices"""
        today = timezone.now().date()
        queryset = self.filter_queryset(self.get_queryset()).filter(
            is_pinned=True,
            is_published=True,
            publish_date__lte=today,
            expiry_date__gte=today
        )
        
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def expired(self, request):
        """Get expired notices (admin only)"""
        if request.user.user_type == 'resident':
            return Response(
                {'error': 'Residents cannot view expired notices'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        today = timezone.now().date()
        queryset = self.filter_queryset(self.get_queryset()).filter(
            expiry_date__lt=today
        )
        
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def upcoming(self, request):
        """Get upcoming/scheduled notices (admin only)"""
        if request.user.user_type == 'resident':
            return Response(
                {'error': 'Residents cannot view upcoming notices'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        today = timezone.now().date()
        queryset = self.filter_queryset(self.get_queryset()).filter(
            publish_date__gt=today
        )
        
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    def mark_as_read(self, request, pk=None):
        """Mark notice as read (residents only)"""
        if request.user.user_type != 'resident' or not hasattr(request.user, 'resident'):
            return Response(
                {'error': 'Only residents can mark notices as read'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        notice = self.get_object()
        notice_view, created = NoticeView.objects.get_or_create(
            notice=notice,
            resident=request.user.resident
        )
        
        notice_view.mark_as_read()
        
        return Response({
            'status': 'success',
            'message': 'Notice marked as read',
            'read_at': notice_view.read_at
        })
    
    @action(detail=True, methods=['post'])
    def toggle_pin(self, request, pk=None):
        """Toggle pin status (admin only)"""
        if request.user.user_type not in ['app_admin', 'society_admin']:
            return Response(
                {'error': 'Only admins can pin/unpin notices'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        notice = self.get_object()
        notice.is_pinned = not notice.is_pinned
        notice.save(update_fields=['is_pinned'])
        
        return Response({
            'status': 'success',
            'is_pinned': notice.is_pinned
        })
    
    @action(detail=True, methods=['post'])
    def toggle_publish(self, request, pk=None):
        """Toggle publish status (admin only)"""
        if request.user.user_type not in ['app_admin', 'society_admin']:
            return Response(
                {'error': 'Only admins can publish/unpublish notices'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        notice = self.get_object()
        notice.is_published = not notice.is_published
        notice.save(update_fields=['is_published'])
        
        return Response({
            'status': 'success',
            'is_published': notice.is_published
        })
    
    @action(detail=True, methods=['post', 'delete'])
    def react(self, request, pk=None):
        """Add or remove reaction to notice (residents only)"""
        if request.user.user_type != 'resident' or not hasattr(request.user, 'resident'):
            return Response(
                {'error': 'Only residents can react to notices'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        notice = self.get_object()
        resident = request.user.resident
        
        if request.method == 'POST':
            reaction_type = request.data.get('reaction_type')
            if not reaction_type:
                return Response(
                    {'error': 'reaction_type is required'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Get or create reaction
            reaction, created = NoticeReaction.objects.update_or_create(
                notice=notice,
                resident=resident,
                defaults={'reaction_type': reaction_type}
            )
            
            serializer = NoticeReactionSerializer(reaction)
            return Response({
                'status': 'success',
                'message': 'Reaction added' if created else 'Reaction updated',
                'reaction': serializer.data
            })
        
        elif request.method == 'DELETE':
            # Remove reaction
            deleted_count = NoticeReaction.objects.filter(
                notice=notice,
                resident=resident
            ).delete()[0]
            
            if deleted_count > 0:
                return Response({
                    'status': 'success',
                    'message': 'Reaction removed'
                })
            else:
                return Response({
                    'status': 'error',
                    'message': 'No reaction found to remove'
                }, status=status.HTTP_404_NOT_FOUND)
    
    @action(detail=True, methods=['get'])
    def statistics(self, request, pk=None):
        """Get detailed statistics for a notice (admin only)"""
        if request.user.user_type not in ['app_admin', 'society_admin']:
            return Response(
                {'error': 'Only admins can view notice statistics'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        notice = self.get_object()
        
        # Get view statistics
        total_residents = Resident.objects.filter(
            society=notice.society
        ).count()
        
        total_views = notice.notice_views.count()
        total_read = notice.notice_views.filter(is_read=True).count()
        
        # Get reaction statistics
        reactions = notice.reactions.values('reaction_type').annotate(
            count=Count('id')
        )
        
        # Get daily view trend (last 7 days)
        from datetime import timedelta
        today = timezone.now().date()
        daily_views = []
        for i in range(7):
            date = today - timedelta(days=i)
            count = notice.notice_views.filter(
                viewed_at__date=date
            ).count()
            daily_views.append({
                'date': date,
                'views': count
            })
        
        return Response({
            'notice_id': notice.id,
            'notice_number': notice.notice_number,
            'title': notice.title,
            'residents': {
                'total': total_residents,
                'viewed': total_views,
                'read': total_read,
                'view_percentage': round((total_views / total_residents * 100) if total_residents > 0 else 0, 2),
                'read_percentage': round((total_read / total_residents * 100) if total_residents > 0 else 0, 2)
            },
            'reactions': {
                'total': notice.reactions.count(),
                'breakdown': {r['reaction_type']: r['count'] for r in reactions}
            },
            'daily_views': daily_views,
            'created_at': notice.created_at,
            'publish_date': notice.publish_date,
            'expiry_date': notice.expiry_date,
            'days_until_expiry': notice.days_until_expiry
        })
    
    @action(detail=True, methods=['get'])
    def viewers(self, request, pk=None):
        """Get list of residents who viewed the notice (admin only)"""
        if request.user.user_type not in ['app_admin', 'society_admin']:
            return Response(
                {'error': 'Only admins can view notice viewers'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        notice = self.get_object()
        views = notice.notice_views.select_related('resident__user').order_by('-viewed_at')
        
        serializer = NoticeViewSerializer(views, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def my_notices(self, request):
        """Get notices for current resident with read/unread status"""
        if request.user.user_type != 'resident' or not hasattr(request.user, 'resident'):
            return Response(
                {'error': 'Only residents can access this endpoint'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        today = timezone.now().date()
        resident = request.user.resident
        
        # Get all active notices
        queryset = self.filter_queryset(self.get_queryset()).filter(
            is_published=True,
            publish_date__lte=today,
            expiry_date__gte=today
        )
        
        # Annotate with read status
        read_status = request.query_params.get('read_status')
        if read_status == 'read':
            queryset = queryset.filter(
                notice_views__resident=resident,
                notice_views__is_read=True
            )
        elif read_status == 'unread':
            queryset = queryset.exclude(
                notice_views__resident=resident,
                notice_views__is_read=True
            )
        
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

# ==================== ADDITIONAL UTILITY ENDPOINTS ====================

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_booking_history(request):
    """
    Get booking history with filters
    
    GET /api/booking/history/
    
    Query Params:
    - vendor_id: Filter by vendor
    - resident_id: Filter by resident
    - society_id: Filter by society
    - status: Filter by final_status
    - start_date: Filter from date (YYYY-MM-DD)
    - end_date: Filter to date (YYYY-MM-DD)
    """
    from .models import BookingHistory
    
    filters = {}
    
    if request.query_params.get('vendor_id'):
        filters['vendor_id'] = request.query_params.get('vendor_id')
    if request.query_params.get('resident_id'):
        filters['resident_id'] = request.query_params.get('resident_id')
    if request.query_params.get('society_id'):
        filters['society_id'] = request.query_params.get('society_id')
    if request.query_params.get('status'):
        filters['final_status'] = request.query_params.get('status')
    
    history = BookingHistory.objects.filter(**filters)
    
    if request.query_params.get('start_date'):
        history = history.filter(booking_date__gte=request.query_params.get('start_date'))
    if request.query_params.get('end_date'):
        history = history.filter(booking_date__lte=request.query_params.get('end_date'))
    
    history_data = []
    for record in history[:100]:  # Limit to 100 records
        history_data.append({
            'booking_number': record.booking_number,
            'resident_name': record.resident_name,
            'society_name': record.society_name,
            'service_name': record.service_name,
            'vendor_name': record.vendor_name,
            'booking_date': str(record.booking_date),
            'booking_time': str(record.booking_time),
            'duration_minutes': record.duration_minutes,
            'final_status': record.final_status,
            'archived_at': record.archived_at.isoformat()
        })
    
    return Response({
        'count': len(history_data),
        'history': history_data
    })


# ==================== Document Management ============================================================

class DocumentTemplateViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing document templates.
    Only accessible by Society Admins.
    """
    serializer_class = DocumentTemplateSerializer
    permission_classes = [IsAuthenticated, IsSocietyAdmin]
    
    def get_queryset(self):
        """Filter templates by admin's society"""
        user = self.request.user
        
        if user.user_type == 'society_admin':
            society_admin = SocietyAdmin.objects.get(user=user)
            return DocumentTemplate.objects.filter(
                society=society_admin.society,
                is_active=True
            ).select_related('society', 'created_by')
        
        return DocumentTemplate.objects.none()
    
    def get_serializer_context(self):
        """Add society to context for validation"""
        context = super().get_serializer_context()
        
        if self.request.user.user_type == 'society_admin':
            society_admin = SocietyAdmin.objects.get(user=self.request.user)
            context['society'] = society_admin.society
        
        return context
    
    @transaction.atomic
    def perform_create(self, serializer):
        """Create template and auto-assign if mandatory"""
        user = self.request.user
        society_admin = SocietyAdmin.objects.get(user=user)
        
        template = serializer.save(
            created_by=user,
            society=society_admin.society
        )
        
        # If mandatory, auto-assign to all active residents
        # if template.is_mandatory:
        #     self._auto_assign_to_residents(template)
    
    @transaction.atomic
    def perform_update(self, serializer):
        """Update template and handle mandatory flag changes"""
        template = self.get_object()
        old_is_mandatory = template.is_mandatory
        
        updated_template = serializer.save()
        
        # # If changed from non-mandatory to mandatory
        # if not old_is_mandatory and updated_template.is_mandatory:
        #     self._auto_assign_to_residents(updated_template)
    
    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        """
        Delete template - only allowed if no documents are assigned
        """
        template = self.get_object()
        
        # Check if any residents have this document assigned
        assigned_count = ResidentDocument.objects.filter(
            template=template
        ).count()
        
        if assigned_count > 0:
            return Response(
                {
                    'error': f'Cannot delete this template. It is currently assigned to {assigned_count} resident(s). Please unassign or delete all associated documents first.',
                    'assigned_count': assigned_count
                },
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # If no assignments, proceed with deletion
        template_name = template.name
        self.perform_destroy(template)
        
        return Response(
            {
                'message': f'Template "{template_name}" deleted successfully.',
                'success': True
            },
            status=status.HTTP_204_NO_CONTENT
        )
    
    # def _auto_assign_to_residents(self, template):
    #     """Auto-assign document to all active residents"""
    #     residents = Resident.objects.filter(
    #         society=template.society,
    #         is_active=True
    #     )
        
    #     documents_to_create = []
    #     now = timezone.now()
    #     for resident in residents:
    #         # Check if already assigned
    #         if not ResidentDocument.objects.filter(
    #             resident=resident,
    #             template=template
    #         ).exists():
    #             documents_to_create.append(
    #                 ResidentDocument(
    #                     resident=resident,
    #                     template=template,
    #                     society=template.society,
    #                     assigned_by=self.request.user,
    #                     is_auto_assigned=True,
    #                     status='pending_upload',
    #                     assigned_at=now,
    #                     calculated_due_date=now.date() + timedelta(days=template.due_days)
    #                 )
    #             )
        
    #     # Bulk create
    #     created_docs = ResidentDocument.objects.bulk_create(documents_to_create)
        
    #     # Create notifications
    #     for doc in created_docs:
    #         create_document_notification(
    #             doc,
    #             notification_type='assignment',
    #             recipient=doc.resident.user
    #         )
        
    #     return len(created_docs)
    
    @action(detail=False, methods=['post'])
    @transaction.atomic
    def assign(self, request):
        """
        Assign document template to specific residents.
        POST /api/societyadmin/documents/assign/
        Body: {
            "template_id": 1,
            "resident_ids": [1, 2, 3]
        }
        """
        template_id = request.data.get('template_id')
        resident_ids = request.data.get('resident_ids', [])
        
        if not template_id:
            return Response(
                {'error': 'template_id is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        if not resident_ids or not isinstance(resident_ids, list):
            return Response(
                {'error': 'resident_ids must be a non-empty list'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Get template and verify it belongs to admin's society
        try:
            user = request.user
            society_admin = SocietyAdmin.objects.get(user=user)
            template = DocumentTemplate.objects.get(
                id=template_id,
                society=society_admin.society
            )
        except DocumentTemplate.DoesNotExist:
            return Response(
                {'error': 'Template not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Get residents and verify they belong to the same society
        residents = Resident.objects.filter(
            id__in=resident_ids,
            society=society_admin.society,
            is_active=True
        )
        
        if residents.count() != len(resident_ids):
            return Response(
                {'error': 'Some residents not found or not active in your society'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        assigned_count = 0
        already_assigned_count = 0
        already_assigned_residents = []
        now = timezone.now()
        
        # Assign documents
        for resident in residents:
            doc, created = ResidentDocument.objects.get_or_create(
                resident=resident,
                template=template,
                defaults={
                    'society': template.society,
                    'assigned_by': request.user,
                    'is_auto_assigned': False,
                    'status': 'pending_upload',
                    'assigned_at': now,
                    'calculated_due_date': now.date() + timedelta(days=template.due_days)
                }
            )
            
            if created:
                assigned_count += 1
                # Create notification
                create_document_notification(
                    doc,
                    notification_type='assignment',
                    recipient=resident.user
                )
            else:
                already_assigned_count += 1
                already_assigned_residents.append({
                    'id': resident.id,
                    'name': resident.user.get_full_name() if resident.user else 'Unknown',
                    'flat': resident.flat_number
                })
        
        response_data = {
            'message': f'Assignment completed',
            'assigned_count': assigned_count,
            'already_assigned_count': already_assigned_count,
            'total_residents': len(resident_ids)
        }
        
        if already_assigned_residents:
            response_data['already_assigned_residents'] = already_assigned_residents
            response_data['warning'] = f'{already_assigned_count} resident(s) already had this document assigned'
        
        return Response(response_data, status=status.HTTP_200_OK)


    @action(detail=False, methods=['post'])
    @transaction.atomic
    def unassign(self, request):
        """
        Unassign document template from specific residents.
        POST /api/societyadmin/documents/unassign/
        Body: {
            "template_id": 1,
            "resident_ids": [1, 2, 3]
        }
        """
        template_id = request.data.get('template_id')
        resident_ids = request.data.get('resident_ids', [])
        
        if not template_id:
            return Response(
                {'error': 'template_id is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        if not resident_ids or not isinstance(resident_ids, list):
            return Response(
                {'error': 'resident_ids must be a non-empty list'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Get template and verify it belongs to admin's society
        try:
            user = request.user
            society_admin = SocietyAdmin.objects.get(user=user)
            template = DocumentTemplate.objects.get(
                id=template_id,
                society=society_admin.society
            )
        except DocumentTemplate.DoesNotExist:
            return Response(
                {'error': 'Template not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Cannot unassign mandatory documents
        # if template.is_mandatory:
        #     return Response(
        #         {'error': 'Cannot unassign mandatory documents'},
        #         status=status.HTTP_400_BAD_REQUEST
        #     )
        
        # Get residents
        residents = Resident.objects.filter(
            id__in=resident_ids,
            society=society_admin.society
        )
        
        # Only unassign documents that are in pending_upload status
        unassigned_docs = ResidentDocument.objects.filter(
            resident__in=residents,
            template=template,
            status='pending_upload'
        )
        
        unassigned_count = unassigned_docs.count()
        
        # Get docs that cannot be unassigned (already uploaded/approved/etc)
        cannot_unassign = ResidentDocument.objects.filter(
            resident__in=residents,
            template=template
        ).exclude(status='pending_upload')
        
        cannot_unassign_count = cannot_unassign.count()
        cannot_unassign_residents = []
        
        for doc in cannot_unassign:
            cannot_unassign_residents.append({
                'id': doc.resident.id,
                'name': doc.resident.user.get_full_name() if doc.resident.user else 'Unknown',
                'flat': doc.resident.flat_number,
                'status': doc.status,
                'reason': f'Document is already {doc.get_status_display()}'
            })
        
        # Delete the documents
        if unassigned_count > 0:
            unassigned_docs.delete()
        
        response_data = {
            'message': 'Unassignment completed',
            'unassigned_count': unassigned_count,
            'cannot_unassign_count': cannot_unassign_count,
            'total_residents': len(resident_ids)
        }
        
        if cannot_unassign_residents:
            response_data['cannot_unassign_residents'] = cannot_unassign_residents
            response_data['warning'] = f'{cannot_unassign_count} resident(s) cannot be unassigned because documents are already uploaded or processed'
        
        return Response(response_data, status=status.HTTP_200_OK)
        
        @action(detail=False, methods=['get'])
        def statistics(self, request):
            """
            Get statistics for all document templates.
            GET /api/admin/documents/statistics/
            """
            user = request.user
            society_admin = SocietyAdmin.objects.get(user=user)
            
            templates = DocumentTemplate.objects.filter(
                society=society_admin.society,
                is_active=True
            ).annotate(
                total_assigned=Count('resident_documents'),
                pending_count=Count(
                    Case(
                        When(
                            resident_documents__status='pending_upload',
                            then=1
                        ),
                        output_field=IntegerField()
                    )
                ),
                under_review_count=Count(
                    Case(
                        When(
                            resident_documents__status='under_review',
                            then=1
                        ),
                        output_field=IntegerField()
                    )
                ),
                approved_count=Count(
                    Case(
                        When(
                            resident_documents__status='approved',
                            then=1
                        ),
                        output_field=IntegerField()
                    )
                )
            )
            
            stats = []
            for template in templates:
                stats.append({
                    'template_id': template.id,
                    'template_name': template.name,
                    'is_mandatory': template.is_mandatory,
                    'total_assigned': template.total_assigned,
                    'pending_upload': template.pending_count,
                    'under_review': template.under_review_count,
                    'approved': template.approved_count
                })
            
            return Response(stats)
        


class ResidentDocumentViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing resident documents.
    Accessible by both residents and society admins.
    """
    permission_classes = [IsAuthenticated]
    
    def get_serializer_class(self):
        """Use appropriate serializer based on action"""
        if self.action == 'list':
            return ResidentDocumentListSerializer
        elif self.action == 'upload':
            return DocumentUploadSerializer
        elif self.action == 'review':
            return DocumentReviewSerializer
        return ResidentDocumentDetailSerializer
    
    def get_queryset(self):
        """Filter documents based on user role"""
        user = self.request.user
        
        if user.user_type == 'resident':
            # Residents see only their documents
            resident = Resident.objects.get(user=user)
            return ResidentDocument.objects.filter(
                resident=resident
            ).select_related(
                'resident', 'template', 'society',
                'assigned_by', 'reviewed_by'
            ).prefetch_related('versions', 'status_logs')
        
        elif user.user_type == 'society_admin':
            # Admins see all documents in their society
            society_admin = SocietyAdmin.objects.get(user=user)
            return ResidentDocument.objects.filter(
                society=society_admin.society
            ).select_related(
                'resident', 'template', 'society',
                'assigned_by', 'reviewed_by'
            ).prefetch_related('versions', 'status_logs')
        
        return ResidentDocument.objects.none()
    
    def list(self, request, *args, **kwargs):
        """
        List documents with optional filtering.
        Supports query params: status, resident_id, template_id
        """
        queryset = self.get_queryset()
        
        # Apply filters
        status_filter = request.query_params.get('status')
        if status_filter:
            queryset = queryset.filter(status=status_filter)
        
        resident_id = request.query_params.get('resident_id')
        if resident_id and request.user.user_type == 'society_admin':
            queryset = queryset.filter(resident_id=resident_id)
        
        template_id = request.query_params.get('template_id')
        if template_id:
            queryset = queryset.filter(template_id=template_id)
        
        # Pagination
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    @transaction.atomic
    def upload(self, request, pk=None):
        """
        Upload document file.
        POST /api/residents/documents/{id}/upload/
        """
        document = self.get_object()
        
        # Check permission
        if request.user.user_type == 'resident':
            if document.resident.user != request.user:
                return Response(
                    {'error': 'Not authorized to upload this document.'},
                    status=status.HTTP_403_FORBIDDEN
                )
        
        serializer = DocumentUploadSerializer(
            document,
            data=request.data,
            context={'request': request}
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        
        # Notify admin
        society_admins = SocietyAdmin.objects.filter(
            society=document.society
        ).select_related('user')
        
        for admin in society_admins:
            create_document_notification(
                document,
                notification_type='under_review',
                recipient=admin.user,
                custom_message=f"{document.resident.user.get_full_name()} "
                              f"uploaded {document.template.name}"
            )
        
        return Response(
            ResidentDocumentDetailSerializer(
                document,
                context={'request': request}
            ).data,
            status=status.HTTP_200_OK
        )
    
    
    @action(detail=True, methods=['post'])
    @transaction.atomic
    def review(self, request, pk=None):
        """
        Approve or reject document.
        POST /api/admin/documents/{id}/review/
        Only accessible by Society Admins.
        """
        # Check admin permission
        if request.user.user_type != 'society_admin':
            return Response(
                {'error': 'Only society admins can review documents.'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        document = self.get_object()
        
        if document.status != 'under_review':
            return Response(
                {'error': f'Cannot review document in {document.status} status.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        serializer = DocumentReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        action_type = serializer.validated_data['action']
        reason = serializer.validated_data.get('reason', '')
        admin_notes = serializer.validated_data.get('admin_notes', '')
        
        old_status = document.status
        
        if action_type == 'approve':
            document.status = 'approved'
            document.approved_by = request.user
            document.approved_at = timezone.now()
            document.reviewed_by = request.user
            document.reviewed_at = timezone.now()
            
            # Calculate expiry date
           
            # Update version
            latest_version = document.versions.first()
            if latest_version:
                latest_version.was_approved = True
                latest_version.save()
            
            notification_type = 'approved'
            message = f"Your {document.template.name} has been approved."
        
        else:  # reject
            document.status = 'rejected'
            document.rejected_by = request.user
            document.rejected_at = timezone.now()
            document.rejected_reason = reason
            document.reviewed_by = request.user
            document.reviewed_at = timezone.now()
            
            # Update version
            latest_version = document.versions.first()
            if latest_version:
                latest_version.was_rejected = True
                latest_version.rejection_reason = reason
                latest_version.save()
            
            notification_type = 'rejected'
            message = f"Your {document.template.name} was rejected. Reason: {reason}"
        
        document.admin_notes = admin_notes
        document.save()
        
        # Create status log
        DocumentStatusLog.objects.create(
            resident_document=document,
            old_status=old_status,
            new_status=document.status,
            changed_by=request.user,
            reason=reason,
            notes=admin_notes
        )
        
        # Notify resident
        create_document_notification(
            document,
            notification_type=notification_type,
            recipient=document.resident.user,
            custom_message=message
        )
        
        return Response(
            ResidentDocumentDetailSerializer(
                document,
                context={'request': request}
            ).data,
            status=status.HTTP_200_OK
        )
    
    @action(detail=False, methods=['get'])
    def pending_review(self, request):
        """
        Get all documents pending review.
        GET /api/admin/documents/pending-review/
        Only accessible by Society Admins.
        """
        if request.user.user_type != 'society_admin':
            return Response(
                {'error': 'Only society admins can access this endpoint.'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        documents = self.get_queryset().filter(
            status='under_review'
        ).order_by('uploaded_at')
        
        serializer = ResidentDocumentListSerializer(
            documents,
            many=True,
            context={'request': request}
        )
        
        return Response(serializer.data)
    
    @action(detail=True, methods=['patch'])
    @transaction.atomic
    def mark_expired(self, request, pk=None):
        """
        Manually mark document as expired.
        PATCH /api/admin/documents/{id}/expire/
        Only accessible by Society Admins.
        """
        if request.user.user_type != 'society_admin':
            return Response(
                {'error': 'Only society admins can mark documents as expired.'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        document = self.get_object()
        
        if document.status != 'approved':
            return Response(
                {'error': 'Only approved documents can be marked as expired.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        old_status = document.status
        document.status = 'expired'
        document.save()
        
        # Create status log
        DocumentStatusLog.objects.create(
            resident_document=document,
            old_status=old_status,
            new_status='expired',
            changed_by=request.user,
            notes="Manually marked as expired by admin"
        )
        
        # Notify resident
        create_document_notification(
            document,
            notification_type='expired',
            recipient=document.resident.user
        )
        
        return Response(
            ResidentDocumentDetailSerializer(
                document,
                context={'request': request}
            ).data
        )
    
    @action(detail=False, methods=['get'])
    def statistics(self, request):
        """
        Get document statistics.
        GET /api/residents/documents/statistics/ (for residents)
        GET /api/admin/documents/statistics/ (for admins)
        """
        queryset = self.get_queryset()
        
        stats = {
            'total_documents': queryset.count(),
            'pending_upload': queryset.filter(status='pending_upload').count(),
            'under_review': queryset.filter(status='under_review').count(),
            'approved': queryset.filter(status='approved').count(),
            'rejected': queryset.filter(status='rejected').count(),
            'expired': queryset.filter(status='expired').count(),
        }
        
        # Calculate overdue and expiring soon
        today = timezone.now().date()
        stats['overdue'] = queryset.filter(
            status='pending_upload',
            calculated_due_date__lt=today
        ).count()
        
        expiry_threshold = today + timedelta(days=30)
        stats['expiring_soon'] = queryset.filter(
            status='approved',
            expiry_date__lte=expiry_threshold,
            expiry_date__gte=today
        ).count()
        
        serializer = DocumentStatisticsSerializer(stats)
        return Response(serializer.data)
    
    def destroy(self, request, *args, **kwargs):
        """Delete document (with restrictions)"""
        document = self.get_object()
        
        # # Check if can delete
        # if not document.can_delete():
        #     return Response(
        #         {
        #             'error': 'Cannot delete approved documents or mandatory documents.'
        #         },
        #         status=status.HTTP_400_BAD_REQUEST
        #     )
        
        # Only resident or admin can delete
        if request.user.user_type == 'resident':
            # if document.resident.user != request.user:
                return Response(
                    {'error': 'You are not authorized to delete requested document(s).'},
                    status=status.HTTP_400_BAD_REQUEST
                )
        
        return super().destroy(request, *args, **kwargs)


class DocumentNotificationViewSet(viewsets.ReadOnlyModelViewSet):
    """
    ViewSet for viewing document notifications.
    """
    serializer_class = DocumentNotificationSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        """Filter notifications by recipient"""
        return DocumentNotification.objects.filter(
            recipient=self.request.user
        ).select_related(
            'resident_document',
            'resident_document__resident',
            'resident_document__template'
        ).order_by('-created_at')
    
    @action(detail=True, methods=['post'])
    def mark_read(self, request, pk=None):
        """
        Mark notification as read.
        POST /api/document-notifications/{id}/mark-read/
        """
        notification = self.get_object()
        notification.mark_as_read()
        
        serializer = self.get_serializer(notification)
        return Response(serializer.data)
    
    @action(detail=False, methods=['post'])
    def mark_all_read(self, request):
        """
        Mark all notifications as read.
        POST /api/document-notifications/mark-all-read/
        """
        notifications = self.get_queryset().filter(is_read=False)
        notifications.update(
            is_read=True,
            read_at=timezone.now()
        )
        
        return Response({
            'message': f'Marked {notifications.count()} notifications as read.'
        })
    


# AMENITIES
