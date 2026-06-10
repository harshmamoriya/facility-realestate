from django.db import models
from django.contrib.auth.models import AbstractUser
from django.core.validators import RegexValidator, MinValueValidator, MaxValueValidator
import random
from django.utils import timezone
from datetime import time
from django.core.validators import FileExtensionValidator
import os

# Create your models here.
class CustomUser(AbstractUser):
    USER_TYPE_CHOICES = (
        ('app_admin', 'App Admin'),
        ('society_admin', 'Society Admin'),
        ('resident', 'Resident'),
        ('vendor', 'Vendor'),
    )
    
    user_type = models.CharField(max_length=20, choices=USER_TYPE_CHOICES, default='app_admin')
    phone_number = models.CharField(
        max_length=15, 
        validators=[RegexValidator(regex=r'^\+?1?\d{9,15}$', message="Phone number must be entered in the format: '+999999999'. Up to 15 digits allowed.")],
        blank=True, 
        null=True
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.username} ({self.get_user_type_display()})"

class GlobalTimeSlotConfiguration(models.Model):
    """Global time slot configuration set by app admin"""
    
    # Working hours
    start_time = models.TimeField(default=time(9, 0), help_text="Service start time (e.g., 09:00 AM)")
    end_time = models.TimeField(default=time(22, 0), help_text="Service end time (e.g., 10:00 PM)")
    
    # Slot duration
    slot_duration_minutes = models.PositiveIntegerField(
        default=60,
        help_text="Duration of each time slot in minutes"
    )
    
    # Days configuration
    working_days = models.CharField(
        max_length=100,
        default="Monday,Tuesday,Wednesday,Thursday,Friday,Saturday",
        help_text="Comma-separated working days"
    )
    
    # Advance booking
    max_advance_booking_days = models.PositiveIntegerField(
        default=30,
        help_text="Maximum days in advance a booking can be made"
    )
    
    min_advance_booking_hours = models.PositiveIntegerField(
        default=2,
        help_text="Minimum hours in advance required for booking"
    )
    
    # Buffer time between bookings
    buffer_time_minutes = models.PositiveIntegerField(
        default=15,
        help_text="Buffer time between consecutive bookings"
    )
    
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(CustomUser, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']
    
    def __str__(self):
        return f"Slot Config: {self.start_time}-{self.end_time} ({self.slot_duration_minutes}min slots)"




class Society(models.Model):
    name = models.CharField(max_length=200)
    address = models.TextField()
    city = models.CharField(max_length=100)
    state = models.CharField(max_length=100)
    pincode = models.CharField(max_length=10)
    phone_number = models.CharField(max_length=15, blank=True, null=True)
    email = models.EmailField(blank=True, null=True)
    registration_number = models.CharField(max_length=100, unique=True)
    website = models.URLField(blank=True, null=True)
    created_by = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='created_societies')
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "Societies"

    def __str__(self):
        return self.name

class SocietyAdmin(models.Model):
    user = models.OneToOneField(
        CustomUser, 
        on_delete=models.CASCADE,
        related_name='society_admin'  
    )
    society = models.ForeignKey(Society, on_delete=models.CASCADE, related_name='admins')
    is_primary = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ['user', 'society']

    def __str__(self):
        return f"{self.user.username} - {self.society.name}"

class Resident(models.Model):
    user = models.OneToOneField(CustomUser, on_delete=models.CASCADE)
    society = models.ForeignKey(Society, on_delete=models.CASCADE, related_name='residents')
    flat_number = models.CharField(max_length=20)
    tower = models.CharField(max_length=50, blank=True, null=True)
    floor = models.CharField(max_length=10, blank=True, null=True)
    emergency_contact_name = models.CharField(max_length=100, blank=True, null=True)
    emergency_contact_phone = models.CharField(max_length=15, blank=True, null=True)
    is_owner = models.BooleanField(default=True)  # Owner or Tenant
    move_in_date = models.DateField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        unique_together = ['society', 'flat_number', 'tower']

    def __str__(self):
        return f"{self.user.username} - {self.society.name} - {self.flat_number}"

class ServiceCategory(models.Model):
    """Categories of services like Maintenance, Security, Cleaning, etc."""
    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True)
    icon = models.CharField(max_length=50, blank=True, help_text="Icon class name")
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='created_service_categories')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "Service Categories"
        ordering = ['name']

    def __str__(self):
        return self.name

class Service(models.Model):
    """Services offered within each category"""
    
    PRICING_TYPE_CHOICES = [
        ('fixed', 'Fixed Price'),
        ('hourly', 'Per Hour'),
        ('monthly', 'Monthly'),
        ('per_unit', 'Per Unit'),
        ('negotiable', 'Negotiable'),
    ]

    name = models.CharField(max_length=200)
    sku = models.CharField(max_length=100, unique=True, help_text="Unique service code")
    category = models.ForeignKey('ServiceCategory', on_delete=models.CASCADE, related_name='services')
    description = models.TextField(blank=True)
    
    pricing_type = models.CharField(max_length=20, choices=PRICING_TYPE_CHOICES, default='fixed')
    price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    unit_label = models.CharField(max_length=50, blank=True, help_text="E.g. per hour, per visit, per sq.ft")
    starts_from = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True, help_text="For negotiable pricing")
    currency = models.CharField(max_length=3, default='INR')

    pre_required_days = models.PositiveIntegerField(default=0, help_text="Number of days required before booking")
    duration_minutes = models.PositiveIntegerField(null=True, blank=True, help_text="Estimated duration of service in minutes")

    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey('CustomUser', on_delete=models.CASCADE, related_name='created_services')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['category__name', 'name']

    def __str__(self):
        return f"{self.category.name} - {self.name}"

    def clean(self):
        """Ensure logical validation between pricing and booking fields"""
        from django.core.exceptions import ValidationError

        if self.pricing_type == 'negotiable' and not self.starts_from:
            raise ValidationError("Negotiable services must have a 'starts_from' value.")
        if self.pricing_type != 'negotiable' and self.price is None:
            raise ValidationError("Non-negotiable services must have a 'price' value.")

class SocietyService(models.Model):
    """Services available in a specific society"""
    society = models.ForeignKey(Society, on_delete=models.CASCADE, related_name='society_services')
    service = models.ForeignKey(Service, on_delete=models.CASCADE)
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(CustomUser, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ['society', 'service']
        ordering = ['service__category__name', 'service__name']

    def __str__(self):
        return f"{self.society.name} - {self.service.name}"
    
class Vendor(models.Model):
    """Vendor/Service Provider profiles"""
    
    # Basic Information
    user = models.OneToOneField(CustomUser, on_delete=models.CASCADE)
    registration_number = models.CharField(max_length=100, blank=True, null=True, help_text="Business registration number")
    
    # Contact Information
    secondary_contact_phone = models.CharField(max_length=15, blank=True, null=True)   
    Emergency_contact_name = models.CharField(max_length=100, blank=True, null=True)
    Emergency_contact_phone = models.CharField(max_length=15, blank=True, null=True)
    # Address Information
    address_line_1 = models.CharField(max_length=200)
    address_line_2 = models.CharField(max_length=200, blank=True)
    city = models.CharField(max_length=100)
    state = models.CharField(max_length=100)
    pincode = models.CharField(max_length=10)
    
    years_of_experience = models.PositiveIntegerField(default=0)
    
    average_rating = models.DecimalField(max_digits=3, decimal_places=2, default=0.00, validators=[MinValueValidator(0), MaxValueValidator(5)])
    
    # Timestamps
    created_by = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='created_vendors')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.username}"

class VendorService(models.Model):
    """Through model for Vendor-Service relationship with custom pricing"""
    vendor = models.ForeignKey(Vendor, on_delete=models.CASCADE)
    service = models.ForeignKey(Service, on_delete=models.CASCADE)
    is_available = models.BooleanField(default=True)
    custom_description = models.TextField(blank=True, help_text="Vendor's custom description for this service")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ['vendor', 'service']
        ordering = ['service__category__name', 'service__name']

    def __str__(self):
        return f"{self.vendor.user.username} - {self.service.name}"

class VendorRating(models.Model):
    """Ratings and reviews for vendors"""
    vendor = models.ForeignKey(Vendor, on_delete=models.CASCADE, related_name='ratings')
    rated_by = models.ForeignKey(CustomUser, on_delete=models.CASCADE)
    service = models.ForeignKey(Service, on_delete=models.CASCADE)
    rating = models.PositiveIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    review = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ['vendor', 'rated_by', 'service']
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.vendor.name} - {self.rating} stars"

class ServiceRequest(models.Model):
    """Service requests made by residents"""
    
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('assigned', 'Assigned'),
        ('in_progress', 'In Progress'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
        ('rejected', 'Rejected'),
    ]
    
    PRIORITY_CHOICES = [
        ('low', 'Low'),
        ('medium', 'Medium'),
        ('high', 'High'),
        ('urgent', 'Urgent'),
    ]
    
    # Basic Information
    request_number = models.CharField(max_length=50, unique=True, editable=False)
    resident = models.ForeignKey(Resident, on_delete=models.CASCADE, related_name='service_requests')
    society = models.ForeignKey(Society, on_delete=models.CASCADE, related_name='service_requests')
    service = models.ForeignKey(Service, on_delete=models.CASCADE, related_name='service_requests')
    
    # Request Details
    description = models.TextField(help_text="Detailed description of the service request")
    priority = models.CharField(max_length=20, choices=PRIORITY_CHOICES, default='low')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    
    # Scheduling
    preferred_date = models.DateField(help_text="Preferred service date")
    preferred_time_slot = models.CharField(max_length=50, blank=True, help_text="E.g., Morning (9AM-12PM), Afternoon (12PM-5PM)")
    scheduled_date = models.DateField(null=True, blank=True, help_text="Actual scheduled date")
    scheduled_time = models.TimeField(null=True, blank=True, help_text="Actual scheduled time")
    
    # Assignment
    assigned_vendor = models.ForeignKey(Vendor, on_delete=models.SET_NULL, null=True, blank=True, related_name='assigned_requests')
    assigned_by = models.ForeignKey(CustomUser, on_delete=models.SET_NULL, null=True, blank=True, related_name='assigned_service_requests')
    assigned_at = models.DateTimeField(null=True, blank=True)
    
    # Completion
    completed_at = models.DateTimeField(null=True, blank=True)
    completion_notes = models.TextField(blank=True, help_text="Notes added upon completion")
    
    # Pricing
    price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    
    # Additional Information
    special_instructions = models.TextField(blank=True, help_text="Any special instructions")
    
    # Images
    image_1 = models.ImageField(upload_to='service_requests/', blank=True, null=True)
    image_2 = models.ImageField(upload_to='service_requests/', blank=True, null=True)
    image_3 = models.ImageField(upload_to='service_requests/', blank=True, null=True)
    
    # Ratings (filled after completion)
    service_rating = models.PositiveIntegerField(
        null=True, 
        blank=True, 
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        help_text="Rating for the service provided"
    )
    vendor_rating = models.PositiveIntegerField(
        null=True, 
        blank=True, 
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        help_text="Rating for the vendor"
    )
    review_comment = models.TextField(blank=True, help_text="Review/feedback from resident")
    booking_status = models.CharField(
        max_length=20,
        choices=[
            ('pending', 'Pending Vendor Approval'),
            ('approved', 'Approved by Vendor'),
            ('rejected', 'Rejected by Vendor'),
            ('in_progress', 'Service In Progress'),
            ('completed', 'Completed'),
            ('cancelled', 'Cancelled'),
            ],
        default='pending'
    )
    
    # Metadata
    created_by = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='created_service_requests')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    # Cancellation
    cancelled_by = models.ForeignKey(CustomUser, on_delete=models.SET_NULL, null=True, blank=True, related_name='cancelled_service_requests')
    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancellation_reason = models.TextField(blank=True)
    
    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['status', 'created_at']),
            models.Index(fields=['resident', 'status']),
            models.Index(fields=['society', 'status']),
            models.Index(fields=['assigned_vendor', 'status']),
        ]
    
    def __str__(self):
        return f"{self.request_number} - {self.service.name} - {self.resident.user.username}"
    
    def save(self, *args, **kwargs):
        if not self.request_number:
            # Generate unique request number
            from django.utils import timezone
            timestamp = timezone.now().strftime('%Y%m%d%H%M%S')
            random_suffix = ''.join([str(random.randint(0, 9)) for _ in range(4)])
            self.request_number = f"SR{timestamp}{random_suffix}"
        
        # Auto-set society from resident
        if self.resident and not self.society_id:
            self.society = self.resident.society
        
        super().save(*args, **kwargs)
    
    def can_cancel(self):
        """Check if request can be cancelled"""
        return self.status in ['pending', 'assigned']
    
    def can_assign_vendor(self):
        """Check if vendor can be assigned"""
        return self.status in ['pending', 'assigned']
    
    def can_complete(self):
        """Check if request can be marked as completed"""
        return self.status in ['assigned', 'in_progress']

class ServiceRequestStatusLog(models.Model):
    """Track status changes for service requests"""
    service_request = models.ForeignKey(ServiceRequest, on_delete=models.CASCADE, related_name='status_logs')
    old_status = models.CharField(max_length=20)
    new_status = models.CharField(max_length=20)
    changed_by = models.ForeignKey(CustomUser, on_delete=models.CASCADE)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.service_request.request_number} - {self.old_status} to {self.new_status}"

class ServiceRequestComment(models.Model):
    """Comments/notes on service requests"""
    service_request = models.ForeignKey(ServiceRequest, on_delete=models.CASCADE, related_name='comments')
    user = models.ForeignKey(CustomUser, on_delete=models.CASCADE)
    comment = models.TextField()
    is_internal = models.BooleanField(default=False, help_text="Internal comment (not visible to resident)")
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['created_at']
    
    def __str__(self):
        return f"Comment by {self.user.username} on {self.service_request.request_number}"

class VendorAvailability(models.Model):
    """Vendor's custom availability overrides"""
    
    vendor = models.ForeignKey(Vendor, on_delete=models.CASCADE, related_name='availability_overrides')
    
    # Date range for this availability rule
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True, help_text="Leave blank for ongoing")
    
    # Time range
    start_time = models.TimeField()
    end_time = models.TimeField()
    
    # Days this applies to
    days_of_week = models.CharField(
        max_length=100,
        help_text="Comma-separated: Monday,Tuesday,Wednesday..."
    )
    
    is_available = models.BooleanField(
        default=True,
        help_text="True=Available, False=Unavailable (leave/holiday)"
    )
    
    reason = models.CharField(max_length=200, blank=True, help_text="Reason for unavailability")
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-start_date']
    
    def __str__(self):
        status = "Available" if self.is_available else "Unavailable"
        return f"{self.vendor.name} - {status} ({self.start_date})"

class ServiceBooking(models.Model):
    """Active bookings - stores only upcoming/ongoing bookings"""
    
    STATUS_CHOICES = [
        ('pending', 'Pending Vendor Approval'),
        ('approved', 'Approved by Vendor'),
        ('rejected', 'Rejected by Vendor'),
        ('in_progress', 'Service In Progress'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
    ]
    
    # Reference
    booking_number = models.CharField(max_length=20, unique=True, editable=False)
    
    # apps relationships
    service_request = models.OneToOneField(
        'ServiceRequest',
        on_delete=models.CASCADE,
        related_name='booking'
    )
    resident = models.ForeignKey(Resident, on_delete=models.CASCADE, related_name='bookings')
    society = models.ForeignKey(Society, on_delete=models.CASCADE, related_name='bookings')
    service = models.ForeignKey(Service, on_delete=models.CASCADE, related_name='bookings')
    vendor = models.ForeignKey(Vendor, on_delete=models.CASCADE, related_name='bookings', null=True, blank=True)
    
    # Booking details
    booking_date = models.DateField()
    booking_time = models.TimeField()
    duration_minutes = models.PositiveIntegerField(default=60)
    
    # Status
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    
    # Vendor response
    vendor_response_at = models.DateTimeField(null=True, blank=True)
    vendor_response_notes = models.TextField(blank=True)
    
    # Service execution
    service_started_at = models.DateTimeField(null=True, blank=True)
    service_completed_at = models.DateTimeField(null=True, blank=True)
    
    # Cancellation
    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancelled_by = models.ForeignKey(
        CustomUser,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='cancelled_bookings'
    )
    cancellation_reason = models.TextField(blank=True)
    
    # Metadata
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['booking_date', 'booking_time']
        indexes = [
            models.Index(fields=['vendor', 'booking_date', 'status']),
            models.Index(fields=['resident', 'status']),
            models.Index(fields=['booking_date', 'booking_time']),
        ]
    
    def save(self, *args, **kwargs):
        if not self.booking_number:
            # Generate unique booking number
            import random
            self.booking_number = f"BK{timezone.now().strftime('%Y%m%d')}{random.randint(1000, 9999)}"
        super().save(*args, **kwargs)
    
    def __str__(self):
        return f"{self.booking_number} - {self.vendor.name} ({self.booking_date} {self.booking_time})"
    
    @property
    def is_past(self):
        """Check if booking is in the past"""
        from datetime import datetime, timedelta
        booking_datetime = datetime.combine(self.booking_date, self.booking_time)
        return booking_datetime < timezone.now()

class BookingHistory(models.Model):
    """Historical record of completed/cancelled bookings"""
    
    # Original booking data (denormalized for history)
    booking_number = models.CharField(max_length=20, db_index=True)
    
    # Relationships (can be null if entities are deleted)
    resident = models.ForeignKey(
        Resident,
        on_delete=models.SET_NULL,
        null=True,
        related_name='booking_history'
    )
    society = models.ForeignKey(
        Society,
        on_delete=models.SET_NULL,
        null=True,
        related_name='booking_history'
    )
    service = models.ForeignKey(
        Service,
        on_delete=models.SET_NULL,
        null=True,
        related_name='booking_history'
    )
    vendor = models.ForeignKey(
        Vendor,
        on_delete=models.SET_NULL,
        null=True,
        related_name='booking_history'
    )
    
    # Denormalized data for reporting even if entities deleted
    resident_name = models.CharField(max_length=200)
    society_name = models.CharField(max_length=200)
    service_name = models.CharField(max_length=200)
    vendor_name = models.CharField(max_length=200)
    
    # Booking details
    booking_date = models.DateField()
    booking_time = models.TimeField()
    duration_minutes = models.PositiveIntegerField()
    
    # Final status
    final_status = models.CharField(max_length=20)
    
    # Timestamps
    booking_created_at = models.DateTimeField()
    vendor_response_at = models.DateTimeField(null=True, blank=True)
    service_started_at = models.DateTimeField(null=True, blank=True)
    service_completed_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    
    # Additional info
    vendor_response_notes = models.TextField(blank=True)
    cancellation_reason = models.TextField(blank=True)
    
    # Archive metadata
    archived_at = models.DateTimeField(auto_now_add=True)
    archived_by = models.ForeignKey(
        CustomUser,
        on_delete=models.SET_NULL,
        null=True,
        related_name='archived_bookings'
    )
    
    class Meta:
        ordering = ['-booking_date', '-booking_time']
        indexes = [
            models.Index(fields=['vendor', 'booking_date']),
            models.Index(fields=['resident', 'booking_date']),
            models.Index(fields=['final_status']),
        ]
        verbose_name_plural = "Booking Histories"
    
    def __str__(self):
        return f"{self.booking_number} - {self.vendor_name} ({self.final_status})"

class VendorNotification(models.Model):
    """Pending notifications for vendors"""
    
    vendor = models.ForeignKey(Vendor, on_delete=models.CASCADE, related_name='notifications')
    booking = models.ForeignKey(ServiceBooking, on_delete=models.CASCADE, related_name='notifications')
    
    # Notification details
    title = models.CharField(max_length=200)
    message = models.TextField()
    
    # Status
    is_read = models.BooleanField(default=False)
    read_at = models.DateTimeField(null=True, blank=True)
    
    # Response deadline
    response_required_by = models.DateTimeField(
        help_text="Vendor must respond by this time"
    )
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['vendor', 'is_read']),
            models.Index(fields=['response_required_by']),
        ]
    
    def __str__(self):
        return f"Notification for {self.vendor.id} - {self.booking.booking_number}"

class ComplaintCategory(models.Model):
    """Complaint categories managed by society admin"""
    
    name = models.CharField(max_length=100)
    society = models.ForeignKey(
        Society, 
        on_delete=models.CASCADE, 
        related_name='complaint_categories'
    )
    is_active = models.BooleanField(default=True)
    
    # Metadata
    created_by = models.ForeignKey(
        CustomUser, 
        on_delete=models.CASCADE, 
        related_name='created_complaint_categories'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        verbose_name_plural = "Complaint Categories"
        unique_together = ['society', 'name']
        ordering = ['name']
    
    def __str__(self):
        return f"{self.society.name} - {self.name}"

class Complaint(models.Model):
    """Complaints raised by residents"""
    
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('resolved', 'Resolved'),
        ('rejected', 'Rejected'),
    ]
    
    PRIORITY_CHOICES = [
        ('low', 'Low'),
        ('medium', 'Medium'),
        ('high', 'High'),
        ('urgent', 'Urgent'),
    ]
    
    # Basic Information
    complaint_number = models.CharField(max_length=50, unique=True, editable=False)
    resident = models.ForeignKey(
        Resident, 
        on_delete=models.CASCADE, 
        related_name='complaints'
    )
    society = models.ForeignKey(
        Society, 
        on_delete=models.CASCADE, 
        related_name='complaints'
    )
    category = models.ForeignKey(
        ComplaintCategory, 
        on_delete=models.PROTECT, 
        related_name='complaints'
    )
    
    # Complaint Details
    title = models.CharField(max_length=200)
    description = models.TextField()
    priority = models.CharField(
        max_length=20, 
        choices=PRIORITY_CHOICES, 
        default='medium'
    )
    # Status
    status = models.CharField(
        max_length=20, 
        choices=STATUS_CHOICES, 
        default='pending'
    )
    
    # Images
    image_1 = models.ImageField(
        upload_to='complaints/', 
        blank=True, 
        null=True
    )
    image_2 = models.ImageField(
        upload_to='complaints/', 
        blank=True, 
        null=True
    )
    image_3 = models.ImageField(
        upload_to='complaints/', 
        blank=True, 
        null=True
    )
    
    # Approval/Rejection
    reviewed_by = models.ForeignKey(
        CustomUser, 
        on_delete=models.SET_NULL, 
        null=True, 
        blank=True, 
        related_name='reviewed_complaints'
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    review_notes = models.TextField(
        blank=True, 
        help_text="Admin notes for approval/rejection"
    )
    
    # Metadata
    created_by = models.ForeignKey(
        CustomUser, 
        on_delete=models.CASCADE, 
        related_name='created_complaints'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['status', 'created_at']),
            models.Index(fields=['resident', 'status']),
            models.Index(fields=['society', 'status']),
            models.Index(fields=['category', 'status']),
        ]
    
    def __str__(self):
        return f"{self.complaint_number} - {self.title}"
    
    def save(self, *args, **kwargs):
        if not self.complaint_number:
            # Generate unique complaint number
            timestamp = timezone.now().strftime('%Y%m%d%H%M%S')
            random_suffix = ''.join([str(random.randint(0, 9)) for _ in range(4)])
            self.complaint_number = f"CP{timestamp}{random_suffix}"
        
        # Auto-set society from resident
        if self.resident and not self.society_id:
            self.society = self.resident.society
        
        super().save(*args, **kwargs)
    
    def is_editable(self):
        """Check if complaint can be edited/deleted"""
        return self.status == 'pending'
    
    def can_add_comment(self):
        """Check if comments can be added"""
        return self.status == 'pending'


class ComplaintComment(models.Model):
    """Comments on complaints by residents and society admins"""
    
    complaint = models.ForeignKey(
        Complaint, 
        on_delete=models.CASCADE, 
        related_name='comments'
    )
    user = models.ForeignKey(
        CustomUser, 
        on_delete=models.CASCADE,
        related_name='complaint_comments'
    )
    comment = models.TextField()
    
    # Metadata
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['created_at']
    
    def __str__(self):
        return f"Comment by {self.user.username} on {self.complaint.complaint_number}"


class ComplaintStatusLog(models.Model):
    """Track status changes for complaints"""
    
    complaint = models.ForeignKey(
        Complaint, 
        on_delete=models.CASCADE, 
        related_name='status_logs'
    )
    old_status = models.CharField(max_length=20)
    new_status = models.CharField(max_length=20)
    changed_by = models.ForeignKey(
        CustomUser, 
        on_delete=models.CASCADE
    )
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.complaint.complaint_number} - {self.old_status} to {self.new_status}"

class NoticeCategory(models.Model):
    """Categories for notices/announcements"""
    
    name = models.CharField(max_length=100)
    society = models.ForeignKey(
        Society, 
        on_delete=models.CASCADE, 
        related_name='notice_categories'
    )
    icon = models.CharField(
        max_length=50, 
        blank=True, 
        help_text="Icon class name (e.g., fa-bell, fa-info-circle)"
    )
    color = models.CharField(
        max_length=20,
        default='blue',
        help_text="Color theme for the category (blue, green, red, yellow, purple)"
    )
    is_active = models.BooleanField(default=True)
    
    # Metadata
    created_by = models.ForeignKey(
        CustomUser, 
        on_delete=models.CASCADE, 
        related_name='created_notice_categories'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        verbose_name_plural = "Notice Categories"
        unique_together = ['society', 'name']
        ordering = ['name']
    
    def __str__(self):
        return f"{self.society.name} - {self.name}"


class Notice(models.Model):
    """Notices and Announcements published by society admin"""
    
    PRIORITY_CHOICES = [
        ('low', 'Low'),
        ('medium', 'Medium'),
        ('high', 'High'),
        ('urgent', 'Urgent'),
    ]
    
    # Basic Information
    notice_number = models.CharField(
        max_length=50, 
        unique=True, 
        editable=False
    )
    society = models.ForeignKey(
        Society, 
        on_delete=models.CASCADE, 
        related_name='notices'
    )
    category = models.ForeignKey(
        NoticeCategory, 
        on_delete=models.PROTECT, 
        related_name='notices',
        null=True,
        blank=True
    )
    
    # Content
    title = models.CharField(max_length=200)
    content = models.TextField(help_text="Main content of the notice")
    priority = models.CharField(
        max_length=20, 
        choices=PRIORITY_CHOICES, 
        default='medium'
    )
    
    # Validity
    publish_date = models.DateField(
        default=timezone.now,
        help_text="Date when notice becomes visible to residents"
    )
    expiry_date = models.DateField(
        help_text="Date when notice expires and becomes hidden"
    )
    
    # Visibility flags
    is_published = models.BooleanField(
        default=True,
        help_text="Unpublish to hide from residents temporarily"
    )
    is_pinned = models.BooleanField(
        default=False,
        help_text="Pinned notices appear at the top"
    )
    
    # Attachments
    attachment_1 = models.FileField(
        upload_to='notices/attachments/', 
        blank=True, 
        null=True,
        help_text="PDF, DOC, or image files"
    )
    attachment_2 = models.FileField(
        upload_to='notices/attachments/', 
        blank=True, 
        null=True
    )
    attachment_3 = models.FileField(
        upload_to='notices/attachments/', 
        blank=True, 
        null=True
    )
    
    # Images
    image = models.ImageField(
        upload_to='notices/images/', 
        blank=True, 
        null=True,
        help_text="Featured image for the notice"
    )
    
    # Contact Information (optional)
    contact_person = models.CharField(
        max_length=100, 
        blank=True,
        help_text="Name of contact person for queries"
    )
    contact_phone = models.CharField(
        max_length=15, 
        blank=True
    )
    contact_email = models.EmailField(blank=True)
    
    # Engagement tracking
    view_count = models.PositiveIntegerField(
        default=0,
        help_text="Number of times notice was viewed"
    )
    
    # Metadata
    created_by = models.ForeignKey(
        CustomUser, 
        on_delete=models.CASCADE, 
        related_name='created_notices'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-is_pinned', '-publish_date', '-created_at']
        indexes = [
            models.Index(fields=['society', 'is_published', 'expiry_date']),
            models.Index(fields=['publish_date', 'expiry_date']),
            models.Index(fields=['-is_pinned', '-publish_date']),
        ]
    
    def __str__(self):
        return f"{self.notice_number} - {self.title}"
    
    def save(self, *args, **kwargs):
        if not self.notice_number:
            # Generate unique notice number
            timestamp = timezone.now().strftime('%Y%m%d%H%M%S')
            random_suffix = ''.join([str(random.randint(0, 9)) for _ in range(4)])
            self.notice_number = f"NT{timestamp}{random_suffix}"
        
        super().save(*args, **kwargs)
    
    @property
    def is_active(self):
        """Check if notice is currently active"""
        today = timezone.now().date()
        return (
            self.is_published and 
            self.publish_date <= today <= self.expiry_date
        )
    
    @property
    def is_expired(self):
        """Check if notice has expired"""
        return timezone.now().date() > self.expiry_date
    
    @property
    def is_upcoming(self):
        """Check if notice is scheduled for future"""
        return timezone.now().date() < self.publish_date
    
    @property
    def is_new(self):
        """Check if notice is new (published within last 7 days)"""
        days_since_publish = (timezone.now().date() - self.publish_date).days
        return days_since_publish <= 7 and self.is_active
    
    @property
    def days_until_expiry(self):
        """Calculate days remaining until expiry"""
        delta = self.expiry_date - timezone.now().date()
        return delta.days if delta.days >= 0 else 0
    
    def increment_view_count(self):
        """Increment view count"""
        self.view_count += 1
        self.save(update_fields=['view_count'])
    
    def can_edit(self):
        """Check if notice can be edited"""
        # Can edit if not expired
        return not self.is_expired
    
    def can_delete(self):
        """Check if notice can be deleted"""
        # Can delete anytime
        return True


class NoticeView(models.Model):
    """Track which residents have viewed which notices"""
    
    notice = models.ForeignKey(
        Notice, 
        on_delete=models.CASCADE, 
        related_name='notice_views'
    )
    resident = models.ForeignKey(
        Resident, 
        on_delete=models.CASCADE, 
        related_name='notice_views'
    )
    viewed_at = models.DateTimeField(auto_now_add=True)
    
    # Track if resident marked as read
    is_read = models.BooleanField(default=False)
    read_at = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        unique_together = ['notice', 'resident']
        ordering = ['-viewed_at']
        indexes = [
            models.Index(fields=['resident', 'is_read']),
            models.Index(fields=['notice', 'viewed_at']),
        ]
    
    def __str__(self):
        return f"{self.resident.user.username} viewed {self.notice.notice_number}"
    
    def mark_as_read(self):
        """Mark notice as read"""
        if not self.is_read:
            self.is_read = True
            self.read_at = timezone.now()
            self.save(update_fields=['is_read', 'read_at'])

class NoticeReaction(models.Model):
    """Reactions (like, helpful, etc.) to notices"""
    
    REACTION_CHOICES = [
        ('like', '👍 Like'),
        ('love', '❤️ Love'),
        ('helpful', '💡 Helpful'),
        ('important', '⭐ Important'),
    ]
    
    notice = models.ForeignKey(
        Notice, 
        on_delete=models.CASCADE, 
        related_name='reactions'
    )
    resident = models.ForeignKey(
        Resident, 
        on_delete=models.CASCADE, 
        related_name='notice_reactions'
    )
    reaction_type = models.CharField(
        max_length=20, 
        choices=REACTION_CHOICES
    )
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        unique_together = ['notice', 'resident']
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.resident.user.username} - {self.reaction_type} - {self.notice.notice_number}"
    

class DocumentVersion(models.Model):
    """
    Track version history of uploaded documents.
    Maintains audit trail of all uploads.
    """
    
    resident_document = models.ForeignKey(
        'ResidentDocument',
        on_delete=models.CASCADE,
        related_name='versions'
    )
    
    # Version Information
    version_number = models.PositiveIntegerField(default=1)
    file = models.FileField(
        upload_to='resident_documents/versions/%Y/%m/',
        validators=[FileExtensionValidator(
            allowed_extensions=['pdf', 'jpg', 'jpeg', 'png', 'doc', 'docx']
        )]
    )
    
    # Upload Information
    uploaded_by = models.ForeignKey(
        'CustomUser',
        on_delete=models.CASCADE,
        related_name='uploaded_document_versions'
    )
    uploaded_at = models.DateTimeField(auto_now_add=True)
    
    # Status at time of upload
    status_at_upload = models.CharField(max_length=20)
    
    # Review Information
    was_approved = models.BooleanField(default=False)
    was_rejected = models.BooleanField(default=False)
    rejection_reason = models.TextField(blank=True)
    
    # Notes
    upload_notes = models.TextField(blank=True)
    
    class Meta:
        ordering = ['-version_number']
        unique_together = ['resident_document', 'version_number']
        indexes = [
            models.Index(fields=['resident_document', '-version_number']),
        ]
    
    def __str__(self):
        return f"v{self.version_number} - {self.resident_document}"
    
    @property
    def file_name(self):
        """Get filename from file path"""
        return os.path.basename(self.file.name)
    
    @property
    def file_size_mb(self):
        """Get file size in MB"""
        return round(self.file.size / (1024 * 1024), 2)


class DocumentStatusLog(models.Model):
    """
    Audit trail for document status changes.
    Tracks all status transitions with timestamps and responsible users.
    """
    
    resident_document = models.ForeignKey(
        'ResidentDocument',
        on_delete=models.CASCADE,
        related_name='status_logs'
    )
    
    # Status Change
    old_status = models.CharField(max_length=20)
    new_status = models.CharField(max_length=20)
    
    # Actor
    changed_by = models.ForeignKey(
        'CustomUser',
        on_delete=models.CASCADE,
        related_name='document_status_changes'
    )
    
    # Details
    reason = models.TextField(
        blank=True,
        help_text="Reason for status change (especially for rejections)"
    )
    notes = models.TextField(blank=True)
    
    # Timestamp
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['resident_document', '-created_at']),
        ]
    
    def __str__(self):
        return f"{self.resident_document} - {self.old_status} → {self.new_status}"


class DocumentNotification(models.Model):
    """
    Notifications for document-related events.
    E.g., reminders, approval/rejection notifications.
    """
    
    NOTIFICATION_TYPE_CHOICES = [
        ('assignment', 'Document Assigned'),
        ('due_reminder', 'Due Date Reminder'),
        ('expiry_reminder', 'Expiry Reminder'),
        ('approved', 'Document Approved'),
        ('rejected', 'Document Rejected'),
        ('expired', 'Document Expired'),
    ]
    
    resident_document = models.ForeignKey(
        'ResidentDocument',
        on_delete=models.CASCADE,
        related_name='notifications'
    )
    
    # Recipient
    recipient = models.ForeignKey(
        'CustomUser',
        on_delete=models.CASCADE,
        related_name='document_notifications'
    )
    
    # Notification Details
    notification_type = models.CharField(
        max_length=20,
        choices=NOTIFICATION_TYPE_CHOICES
    )
    title = models.CharField(max_length=200)
    message = models.TextField()
    
    # Status
    is_read = models.BooleanField(default=False)
    read_at = models.DateTimeField(null=True, blank=True)
    
    # Metadata
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['recipient', 'is_read', '-created_at']),
            models.Index(fields=['resident_document', '-created_at']),
        ]
    
    def __str__(self):
        return f"{self.notification_type} - {self.recipient.username}"
    
    def mark_as_read(self):
        """Mark notification as read"""
        if not self.is_read:
            self.is_read = True
            self.read_at = timezone.now()
            self.save(update_fields=['is_read', 'read_at'])

class DocumentTemplate(models.Model):
    """
    Document templates created by Society Admin.
    Defines types/categories of documents that residents need to submit.
    """
    
    
    # Basic Information
    name = models.CharField(
        max_length=200,
        help_text="E.g., 'Aadhaar Card', 'Rent Agreement'"
    )
    description = models.TextField(
        blank=True,
        help_text="Instructions for residents on what to upload"
    )
    
    # Assignment Rules
    is_mandatory = models.BooleanField(
        default=False,
        help_text="If true, auto-assigns to all residents (existing and new)"
    )
    
    # Due Days Configuration
    due_days = models.PositiveIntegerField(
        default=7,
        help_text="Number of days from assignment date to submit the document"
    )
    
    # Expiry Configuration - REMOVED validity_period_days
    has_expiry = models.BooleanField(
        default=False,
        help_text="Whether this document type requires an expiry date"
    )
    
    # File Configuration
    allowed_file_types = models.CharField(
        max_length=100,
        default='pdf,jpg,jpeg,png',
        help_text="Comma-separated file extensions allowed"
    )
    max_file_size_mb = models.PositiveIntegerField(
        default=5,
        help_text="Maximum file size in MB"
    )
    
    # Society Context
    society = models.ForeignKey(
        'Society',
        on_delete=models.CASCADE,
        related_name='document_templates'
    )
    
    # Metadata
    created_by = models.ForeignKey(
        'CustomUser',
        on_delete=models.CASCADE,
        related_name='created_document_templates'
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        unique_together = ['society', 'name']
        ordering = [ 'name']
        indexes = [
            models.Index(fields=['society', 'is_active']),
            models.Index(fields=['is_mandatory', 'is_active']),
        ]
    
    def __str__(self):
        return f"{self.society.name} - {self.name}"
    
    def get_allowed_extensions(self):
        """Return list of allowed file extensions"""
        return [ext.strip() for ext in self.allowed_file_types.split(',')]


class ResidentDocument(models.Model):
    """
    Document instances assigned to residents.
    Tracks upload, approval, and expiry status.
    """
    
    STATUS_CHOICES = [
        ('pending_upload', 'Pending Upload'),
        ('under_review', 'Under Review'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
        ('expired', 'Expired'),
    ]
    
    # apps Relationships
    resident = models.ForeignKey(
        'Resident',
        on_delete=models.CASCADE,
        related_name='documents'
    )
    template = models.ForeignKey(
        'DocumentTemplate',
        on_delete=models.PROTECT,
        related_name='resident_documents'
    )
    society = models.ForeignKey(
        'Society',
        on_delete=models.CASCADE,
        related_name='resident_documents'
    )
    
    # Assignment Information
    assigned_by = models.ForeignKey(
        'CustomUser',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_documents'
    )
    assigned_at = models.DateTimeField(auto_now_add=True)
    is_auto_assigned = models.BooleanField(
        default=False,
        help_text="True if assigned automatically due to mandatory flag"
    )
    
    # Upload Information
    file = models.FileField(
        upload_to='resident_documents/%Y/%m/',
        null=True,
        blank=True,
        validators=[FileExtensionValidator(
            allowed_extensions=['pdf', 'jpg', 'jpeg', 'png', 'doc', 'docx']
        )]
    )
    uploaded_at = models.DateTimeField(null=True, blank=True)
    
    # Status
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='pending_upload'
    )
    
    # Due Date - CALCULATED from assigned_at + template.due_days
    calculated_due_date = models.DateField(
        null=True,
        blank=True,
        help_text="Auto-calculated: assigned_at + due_days"
    )
    
    # Expiry Date - ENTERED BY RESIDENT during upload
    expiry_date = models.DateField(
        null=True,
        blank=True,
        help_text="Expiry date entered by resident (if template.has_expiry=True)"
    )
    
    # Review Information
    reviewed_by = models.ForeignKey(
        'CustomUser',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reviewed_documents'
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    
    # Approval
    approved_by = models.ForeignKey(
        'CustomUser',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='approved_documents'
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    
    # Rejection
    rejected_by = models.ForeignKey(
        'CustomUser',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='rejected_documents'
    )
    rejected_at = models.DateTimeField(null=True, blank=True)
    rejected_reason = models.TextField(blank=True)
    
    # Notes
    admin_notes = models.TextField(
        blank=True,
        help_text="Internal notes by admin (not visible to resident)"
    )
    resident_notes = models.TextField(
        blank=True,
        help_text="Notes/comments by resident"
    )
    
    # Metadata
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        unique_together = ['resident', 'template']
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['resident', 'status']),
            models.Index(fields=['society', 'status']),
            models.Index(fields=['template', 'status']),
            models.Index(fields=['status', 'calculated_due_date']),
            models.Index(fields=['expiry_date', 'status']),
        ]
    
    def __str__(self):
        return f"{self.resident.user.username} - {self.template.name} ({self.status})"
    
    def clean(self):
        """Validation rules"""
        from django.core.exceptions import ValidationError
        
        # Ensure society matches
        if self.resident and self.resident.society != self.society:
            raise ValidationError("Resident and document society must match.")
        
        if self.template and self.template.society != self.society:
            raise ValidationError("Template and document society must match.")
        
        # File upload validation
        if self.file and self.status == 'pending_upload':
            self.status = 'under_review'
        
        # Expiry date validation
        if self.template and self.template.has_expiry:
            if self.file and not self.expiry_date:
                raise ValidationError({
                    'expiry_date': 'Expiry date is required for this document type.'
                })
    
    def save(self, *args, **kwargs):
        from datetime import timedelta
        
        # Auto-set society from resident
        if not self.society_id and self.resident:
            self.society = self.resident.society
        
        # Calculate due date from assignment date + due_days
        if not self.calculated_due_date and self.assigned_at and self.template:
            self.calculated_due_date = (
                self.assigned_at.date() + 
                timedelta(days=self.template.due_days)
            )
        
        super().save(*args, **kwargs)
    
    def can_upload(self):
        """Check if resident can upload/re-upload"""
        return self.status in ['pending_upload', 'rejected', 'expired']
    
    def can_delete(self):
        """Check if document can be deleted"""
        # Cannot delete approved docs or mandatory docs
        if self.status == 'approved':
            return False
        if self.template.is_mandatory:
            return False
        return True
    
    def is_overdue(self):
        """Check if document is past calculated due date"""
        if self.calculated_due_date and self.status == 'pending_upload':
            return timezone.now().date() > self.calculated_due_date
        return False
    
    def days_until_due(self):
        """Calculate days remaining until due date"""
        if self.calculated_due_date and self.status == 'pending_upload':
            delta = self.calculated_due_date - timezone.now().date()
            return delta.days
        return None
    
    def is_expiring_soon(self, days=30):
        """Check if document is expiring within specified days"""
        if self.expiry_date and self.status == 'approved':
            days_until_expiry = (self.expiry_date - timezone.now().date()).days
            return 0 < days_until_expiry <= days
        return False
    
    def days_until_expiry(self):
        """Calculate days remaining until expiry"""
        if self.expiry_date and self.status == 'approved':
            delta = self.expiry_date - timezone.now().date()
            return delta.days if delta.days >= 0 else 0
        return None
    
    @property
    def file_name(self):
        """Get filename from file path"""
        if self.file:
            return os.path.basename(self.file.name)
        return None
    
    @property
    def file_size_mb(self):
        """Get file size in MB"""
        if self.file:
            return round(self.file.size / (1024 * 1024), 2)
        return None