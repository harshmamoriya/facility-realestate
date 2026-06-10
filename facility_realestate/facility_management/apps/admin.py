# # society_mgmt/apps/admin.py
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import (
    CustomUser, Society, SocietyAdmin, Resident,
    ServiceCategory, Service, Vendor, VendorService, 
    SocietyService, VendorRating,
    Notice, NoticeCategory, NoticeView,  NoticeReaction
)


class CustomUserAdmin(UserAdmin):
    model = CustomUser
    list_display = ('username', 'email', 'first_name', 'last_name', 'user_type', 'is_active', 'date_joined')
    list_filter = ('user_type', 'is_active', 'is_staff', 'date_joined')
    search_fields = ('username', 'email', 'first_name', 'last_name', 'phone_number')
    ordering = ('-date_joined',)
    
    fieldsets = UserAdmin.fieldsets + (
        ('Additional Info', {
            'fields': ('user_type', 'phone_number')
        }),
    )
    
    add_fieldsets = UserAdmin.add_fieldsets + (
        ('Additional Info', {
            'fields': ('user_type', 'phone_number', 'email', 'first_name', 'last_name')
        }),
    )

# @admin.register(Society)
# class SocietyAdmins(admin.ModelAdmin):
#     list_display = ('name', 'city', 'state', 'registration_number', 'created_by', 'is_active', 'created_at')
#     list_filter = ('is_active', 'state', 'city', 'created_at')
#     search_fields = ('name', 'registration_number', 'city', 'state')
#     readonly_fields = ('created_at', 'updated_at')
#     ordering = ('-created_at',)
    
#     fieldsets = (
#         ('Basic Information', {
#             'fields': ('name', 'registration_number', 'created_by')
#         }),
#         ('Address', {
#             'fields': ('address', 'city', 'state', 'pincode')
#         }),
#         ('Contact Information', {
#             'fields': ('phone_number', 'email')
#         }),
#         ('Status', {
#             'fields': ('is_active',)
#         }),
#         ('Timestamps', {
#             'fields': ('created_at', 'updated_at'),
#             'classes': ('collapse',)
#         }),
#     )

# @admin.register(SocietyAdmin)
# class SocietyAdminAdmin(admin.ModelAdmin):
#     list_display = ('user', 'society', 'is_primary', 'created_at')
#     list_filter = ('is_primary', 'society', 'created_at')
#     search_fields = ('user__username', 'user__email', 'society__name')
#     ordering = ('-created_at',)

# @admin.register(Resident)
# class ResidentAdmin(admin.ModelAdmin):
#     list_display = ('user', 'society', 'flat_number', 'tower', 'is_owner', 'move_in_date', 'created_at')
#     list_filter = ('is_owner', 'society', 'tower', 'created_at')
#     search_fields = ('user__username', 'user__email', 'society__name', 'flat_number')
#     ordering = ('-created_at',)
    
#     fieldsets = (
#         ('User Information', {
#             'fields': ('user', 'society')
#         }),
#         ('Flat Details', {
#             'fields': ('flat_number', 'tower', 'floor', 'is_owner', 'move_in_date')
#         }),
#         ('Emergency Contact', {
#             'fields': ('emergency_contact_name', 'emergency_contact_phone'),
#             'classes': ('collapse',)
#         }),
#         ('Timestamps', {
#             'fields': ('created_at',),
#             'classes': ('collapse',)
#         }),
#     )

# @admin.register(ServiceCategory)
# class ServiceCategoryAdmin(admin.ModelAdmin):
#     list_display = ('name', 'is_active', 'created_by', 'created_at')
#     list_filter = ('is_active', 'created_at')
#     search_fields = ('name', 'description')
#     ordering = ('name',)
    
# @admin.register(Service)
# class ServiceAdmin(admin.ModelAdmin):
#     list_display = (
#         'name', 
#         'category', 
#         'pricing_type', 
#         'price', 
#         'unit_label', 
#         'starts_from',
#         'pre_required_days', 
#         'is_active', 
#         'created_at'
#     )
#     list_filter = (
#         'category', 
#         'pricing_type', 
#         'pre_required_days', 
#         'is_active', 
#         'created_at'
#     )
#     search_fields = ('name', 'description', 'category__name', 'sku')
#     ordering = ('category__name', 'name')

# @admin.register(Vendor)
# class VendorAdmin(admin.ModelAdmin):
#     list_display = ('name', 'primary_contact_name', 'city', 'status', 'average_rating', 'created_at')
#     list_filter = ( 'status', 'city', 'state', 'created_at')
#     search_fields = ('name', 'primary_contact_name', 'email', 'registration_number')
#     ordering = ('-created_at')
#     readonly_fields = ('average_rating', 'created_at', 'updated_at')
    
#     fieldsets = (
#         ('Basic Information', {
#             'fields': ('name', 'vendor_type', 'registration_number', 'status')
#         }),
#         ('Contact Information', {
#             'fields': ('primary_contact_name', 'primary_contact_phone', 'secondary_contact_phone', 
#                       'email', 'website')
#         }),
#         ('Address', {
#             'fields': ('address_line_1', 'address_line_2', 'city', 'state', 'pincode', 'service_areas')
#         }),
#         ('Business Details', {
#             'fields': ('years_of_experience')
#         }),
#         ('Ratings & Approval', {
#             'fields': ('average_rating', 'approved_by', 'approved_at'),
#             'classes': ('collapse',)
#         }),

#         ('Timestamps', {
#             'fields': ('created_at', 'updated_at'),
#             'classes': ('collapse',)
#         }),
#     )

# @admin.register(VendorService)
# class VendorServiceAdmin(admin.ModelAdmin):
#     list_display = ('vendor', 'service', 'vendor_price', 'is_available', 'created_at')
#     list_filter = ('is_available', 'service__category', 'created_at')
#     search_fields = ('vendor__name', 'service__name')

# @admin.register(SocietyService)
# class SocietyServiceAdmin(admin.ModelAdmin):
#     list_display = ('society', 'service', 'is_active', 'created_at')
#     list_filter = ('is_active', 'service__category', 'society', 'created_at')
#     search_fields = ('society__name', 'service__name')

# @admin.register(VendorRating)
# class VendorRatingAdmin(admin.ModelAdmin):
#     list_display = ('vendor', 'rated_by', 'service', 'rating', 'created_at')
#     list_filter = ('rating', 'service', 'created_at')
#     search_fields = ('vendor__name', 'rated_by__username', 'service__name')
#     readonly_fields = ('created_at',)

# readonly_fields = ('created_at', 'updated_at')
# ordering = ('-created_at',)
    
# fieldsets = (
#         ('Basic Information', {
#             'fields': ('name', 'registration_number', 'created_by')
#         }),
#         ('Address', {
#             'fields': ('address', 'city', 'state', 'pincode')
#         }),
#         ('Contact Information', {
#             'fields': ('phone_number', 'email')
#         }),
#         ('Status', {
#             'fields': ('is_active',)
#         }),
#         ('Timestamps', {
#             'fields': ('created_at', 'updated_at'),
#             'classes': ('collapse',)
#         }),
#     )

@admin.register(NoticeCategory)
class NoticeCategoryAdmin(admin.ModelAdmin):
    list_display = ['name', 'society', 'icon', 'color', 'is_active', 'notice_count', 'created_at']
    list_filter = ['is_active', 'society', 'created_at']
    search_fields = ['name', 'society__name']
    readonly_fields = ['created_by', 'created_at', 'updated_at']
    
    def notice_count(self, obj):
        return obj.notices.count()
    notice_count.short_description = 'Total Notices'


class NoticeReactionInline(admin.TabularInline):
    model = NoticeReaction
    extra = 0
    readonly_fields = ['resident', 'reaction_type', 'created_at']


@admin.register(Notice)
class NoticeAdmin(admin.ModelAdmin):
    list_display = [
        'notice_number', 'title', 'society', 
        'priority', 'publish_date', 'expiry_date', 'status_badge',
        'is_pinned', 'view_count', 'created_by'
    ]
    list_filter = [
        'priority', 'is_published', 'is_pinned',
        'publish_date', 'expiry_date', 'society', 'category'
    ]
    search_fields = ['title', 'content', 'notice_number', 'society__name']
    readonly_fields = [
        'notice_number', 'created_by', 'view_count', 
        'created_at', 'updated_at', 'status_display'
    ]
    
    fieldsets = (
        ('Basic Information', {
            'fields': ('notice_number', 'society', 'category', 'title', 'content')
        }),
        ('Classification', {
            'fields': ('notice_type', 'priority')
        }),
        ('Scheduling', {
            'fields': ('publish_date', 'expiry_date', 'is_published', 'is_pinned')
        }),
        ('Attachments', {
            'fields': ('image', 'attachment_1', 'attachment_2', 'attachment_3'),
            'classes': ('collapse',)
        }),
        ('Contact Information', {
            'fields': ('contact_person', 'contact_phone', 'contact_email'),
            'classes': ('collapse',)
        }),
        ('Metadata', {
            'fields': ('status_display', 'view_count', 'created_by', 'created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )
    
    inlines = [NoticeReactionInline]
    
    def status_badge(self, obj):
        """Display colored status badge"""
        if obj.is_active:
            color = 'green'
            text = 'Active'
        elif obj.is_expired:
            color = 'red'
            text = 'Expired'
        elif obj.is_upcoming:
            color = 'orange'
            text = 'Upcoming'
        else:
            color = 'gray'
            text = 'Draft'
        
        return format_html(
            '<span style="background-color: {}; color: white; padding: 3px 10px; border-radius: 3px;">{}</span>',
            color, text
        )
    status_badge.short_description = 'Status'
    
    def status_display(self, obj):
        """Display detailed status information"""
        status = []
        if obj.is_new:
            status.append('🆕 New')
        if obj.is_pinned:
            status.append('📌 Pinned')
        if obj.is_active:
            status.append(f'✅ Active (expires in {obj.days_until_expiry} days)')
        elif obj.is_expired:
            status.append('❌ Expired')
        elif obj.is_upcoming:
            status.append('⏰ Scheduled for future')
        
        return format_html('<br>'.join(status))
    status_display.short_description = 'Status Details'
    
    def save_model(self, request, obj, form, change):
        """Set created_by on save"""
        if not change:
            obj.created_by = request.user
        super().save_model(request, obj, form, change)


@admin.register(NoticeView)
class NoticeViewAdmin(admin.ModelAdmin):
    list_display = ['notice', 'resident', 'viewed_at', 'is_read', 'read_at']
    list_filter = ['is_read', 'viewed_at', 'read_at']
    search_fields = ['notice__title', 'resident__user__username']
    readonly_fields = ['notice', 'resident', 'viewed_at', 'read_at']

@admin.register(NoticeReaction)
class NoticeReactionAdmin(admin.ModelAdmin):
    list_display = ['notice', 'resident', 'reaction_type', 'created_at']
    list_filter = ['reaction_type', 'created_at']
    search_fields = ['notice__title', 'resident__user__username']
    readonly_fields = ['created_at']
# # Register the custom user admin
try:
    admin.site.unregister(CustomUser)  # only if it was already registered
except admin.sites.NotRegistered:
    pass
admin.site.register(CustomUser, CustomUserAdmin)

# Customize admin site headers
admin.site.site_header = "Society Facility Management"
admin.site.site_title = "Society Admin"
admin.site.index_title = "Welcome to Society Facility Management System"