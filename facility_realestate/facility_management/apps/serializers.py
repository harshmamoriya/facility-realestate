# society_mgmt/apps/serializers.py
from rest_framework import serializers
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from .models import *
from django.contrib.auth.hashers import make_password
from datetime import datetime, timedelta, time
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.exceptions import TokenError


class GlobalTimeSlotConfigurationSerializer(serializers.ModelSerializer):
    """Serializer for global time slot configuration"""
    
    class Meta:
        model = GlobalTimeSlotConfiguration
        fields = [
            'id', 'start_time', 'end_time', 'slot_duration_minutes',
            'working_days', 'max_advance_booking_days', 'min_advance_booking_hours',
            'buffer_time_minutes', 'is_active', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']
    
    def validate(self, data):
        """Validate time slot configuration"""
        if data.get('start_time') and data.get('end_time'):
            if data['start_time'] >= data['end_time']:
                raise serializers.ValidationError("End time must be after start time")
        
        if data.get('slot_duration_minutes', 0) < 15:
            raise serializers.ValidationError("Slot duration must be at least 15 minutes")
        
        if data.get('slot_duration_minutes', 0) > 480:
            raise serializers.ValidationError("Slot duration cannot exceed 8 hours")
        
        return data

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomUser
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'phone_number']
        read_only_fields = ['id']

class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(write_only=True)
    
    def validate(self, attrs):
        username = attrs.get('username')
        password = attrs.get('password')
        
        if username and password:
            print("username",username)
            user = authenticate(username=username, password=password)
            if not user:
                raise serializers.ValidationError('Invalid credentials.')
            if not user.is_active:
                raise serializers.ValidationError('User account is disabled.')
            attrs['user'] = user
        else:
            raise serializers.ValidationError('Must include username and password.')
        
        return attrs

# class LoginSerializer(serializers.Serializer):
#     username = serializers.CharField()
#     password = serializers.CharField(write_only=True)

#     def validate(self, data):
#         username = data.get('username')
#         password = data.get('password')

#         if username and password:
#             # Try to authenticate with username
#             user = authenticate(username=username, password=password)
            
#             # If username authentication fails, try email
#             if not user:
#                 try:
#                     user_obj = User.objects.get(email=username)
#                     user = authenticate(username=user_obj.username, password=password)
#                 except User.DoesNotExist:
#                     pass

#             if user:
#                 if not user.is_active:
#                     raise serializers.ValidationError('User account is disabled.')
#                 data['user'] = user
#             else:
#                 raise serializers.ValidationError('Invalid credentials.')
#         else:
#             raise serializers.ValidationError('Must include "username" and "password".')

#         return data


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField()

    def validate(self, attrs):
        self.token = attrs['refresh']
        return attrs

    def save(self, **kwargs):
        try:
            RefreshToken(self.token).blacklist()
        except TokenError:
            raise serializers.ValidationError('Invalid or expired token')


class ServiceCategorySerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(source='created_by.get_full_name', read_only=True)
    service_count = serializers.SerializerMethodField()
    
    class Meta:
        model = ServiceCategory
        fields = [
            'id', 'name', 'description', 'icon', 'is_active',
            'created_by', 'created_by_name', 'service_count',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['created_by', 'created_at', 'updated_at']
    
    def get_service_count(self, obj):
        """Return count of active services in this category"""
        return obj.services.filter(is_active=True).count()
    
    def validate_name(self, value):
        """Ensure name is unique and not empty"""
        if not value or not value.strip():
            raise serializers.ValidationError("Category name cannot be empty")
        
        # Check uniqueness on update
        if self.instance:
            if ServiceCategory.objects.exclude(pk=self.instance.pk).filter(name__iexact=value.strip()).exists():
                raise serializers.ValidationError("Category with this name already exists")
        else:
            if ServiceCategory.objects.filter(name__iexact=value.strip()).exists():
                raise serializers.ValidationError("Category with this name already exists")
        
        return value.strip()
    
    def validate_icon(self, value):
        """Validate icon class name format"""
        if value and not value.strip():
            return ''
        return value.strip() if value else ''
    
    def validate(self, attrs):
        """Validate category update - prevent deactivation if active services exist"""
        # Only check during update (when self.instance exists)
        if self.instance:
            # Check if is_active is being changed from True to False
            is_active_in_request = attrs.get('is_active', self.instance.is_active)
            
            if self.instance.is_active and not is_active_in_request:
                # Count active services in this category
                active_services_count = self.instance.services.filter(is_active=True).count()
                
                if active_services_count > 0:
                    raise serializers.ValidationError({
                        'is_active': f"Cannot deactivate category with {active_services_count} active service(s). "
                                   f"Please deactivate or reassign the services first."
                    })
        
        return attrs

    

class ServiceSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    created_by_name = serializers.CharField(source='created_by.get_full_name', read_only=True)
    
    class Meta:
        model = Service
        fields = [
            'id', 'name', 'sku', 'category', 'category_name', 'description',
            'pricing_type', 'price', 'unit_label', 'starts_from', 'currency',
            'pre_required_days', 'duration_minutes',
            'is_active', 'created_by', 'created_by_name', 'created_at', 'updated_at'
        ]
        read_only_fields = ['created_by', 'created_at', 'updated_at']
    
    def validate_sku(self, value):
        """Ensure SKU is unique and properly formatted"""
        if not value or not value.strip():
            raise serializers.ValidationError("SKU cannot be empty")
        
        # Check uniqueness on update
        if self.instance:
            if Service.objects.exclude(pk=self.instance.pk).filter(sku=value).exists():
                raise serializers.ValidationError("Service with this SKU already exists")
        
        return value.strip().upper()
    
    def validate_category(self, value):
        """Ensure category exists and is active"""
        if not value.is_active:
            raise serializers.ValidationError("Cannot create service under inactive category")
        return value
    
    def validate_price(self, value):
        """Validate price is positive"""
        if value is not None and value < 0:
            raise serializers.ValidationError("Price cannot be negative")
        return value
    
    def validate_starts_from(self, value):
        """Validate starts_from is positive"""
        if value is not None and value < 0:
            raise serializers.ValidationError("Starting price cannot be negative")
        return value
    
    def validate_max_advance_booking_days(self, value):
        """Validate booking days is reasonable"""
        if value < 1:
            raise serializers.ValidationError("Max advance booking days must be at least 1")
        if value > 365:
            raise serializers.ValidationError("Max advance booking days cannot exceed 365")
        return value
    
    def validate_duration_minutes(self, value):
        """Validate duration is positive"""
        if value is not None and value <= 0:
            raise serializers.ValidationError("Duration must be greater than 0")
        return value
    
    def validate(self, data):
        """Cross-field validation based on pricing type"""
        pricing_type = data.get('pricing_type', getattr(self.instance, 'pricing_type', None))
        price = data.get('price', getattr(self.instance, 'price', None))
        starts_from = data.get('starts_from', getattr(self.instance, 'starts_from', None))
        
        # Validate pricing based on pricing_type
        if pricing_type == 'negotiable':
            if starts_from is None or starts_from <= 0:
                raise serializers.ValidationError({
                    'starts_from': "Negotiable services must have a valid 'starts_from' value greater than 0"
                })
            # For negotiable, price should be None or not required
            if 'price' in data and data['price'] is not None:
                data['price'] = None  # Clear price for negotiable
        
        else:  # fixed, hourly, monthly, per_unit
            if price is None or price <= 0:
                raise serializers.ValidationError({
                    'price': f"Services with pricing type '{pricing_type}' must have a valid price greater than 0"
                })
            # For non-negotiable, starts_from should be None
            if 'starts_from' in data and data['starts_from'] is not None:
                data['starts_from'] = None  # Clear starts_from for non-negotiable
        
        # Validate unit_label for specific pricing types
        unit_label = data.get('unit_label', getattr(self.instance, 'unit_label', ''))
        if pricing_type in ['hourly', 'per_unit'] and not unit_label:
            # Set default unit labels
            if pricing_type == 'hourly':
                data['unit_label'] = 'per hour'
            elif pricing_type == 'per_unit':
                data['unit_label'] = 'per unit'
        
        return data
    
    def create(self, validated_data):
        """Create service with model-level validation"""
        try:
            service = Service(**validated_data)
            service.full_clean()  # Run model validation
            service.save()
            return service
        except DjangoValidationError as e:
            raise serializers.ValidationError(e.message_dict)
    
    def update(self, instance, validated_data):
        """Update service with model-level validation"""
        try:
            for attr, value in validated_data.items():
                setattr(instance, attr, value)
            instance.full_clean()  # Run model validation
            instance.save()
            return instance
        except DjangoValidationError as e:
            raise serializers.ValidationError(e.message_dict)

class AdminUserDataSerializer(serializers.Serializer):
    username = serializers.CharField(required=True)
    email = serializers.EmailField(required=True)
    phone_number = serializers.CharField(required=True)
    first_name = serializers.CharField(required=True)
    last_name = serializers.CharField(required=True)
    password = serializers.CharField(write_only=True, required=True)

class SocietyWithAdminSerializer(serializers.ModelSerializer):
    """Serializer for creating/updating society with admin"""
    admin_user_data = AdminUserDataSerializer(write_only=True, required=False)
    society_admin_info = serializers.SerializerMethodField()
    total_residents = serializers.SerializerMethodField()
    total_services = serializers.SerializerMethodField()
    
    class Meta:
        model = Society
        fields = ['id', 'name', 'address', 'city', 'state', 'pincode',
                 'phone_number', 'email', 'registration_number', 'website',
                 'is_active', 'created_at', 'admin_user_data',
                 'society_admin_info', 'total_residents', 'total_services']
        read_only_fields = ['id', 'created_at', 'society_admin_info', 
                           'total_residents', 'total_services']
        extra_kwargs = {
            'phone_number': {'required': True},
            'email': {'required': True},
        }

    def validate_name(self, value):
        """Validate society name is unique (case-insensitive, exclude current instance on update)"""
        if not value:
            return value
            
        instance = self.instance
        query = Society.objects.filter(name__iexact=value)
        
        # Exclude current instance if updating
        if instance is not None:
            query = query.exclude(id=instance.id)
        
        if query.exists():
            existing_society = query.first()
            raise serializers.ValidationError(
                f"Society with this name already exists as '{existing_society.name}'."
            )
        
        return value
    
    def validate_phone_number(self, value):
        """Validate phone number is unique (exclude current instance on update)"""
        if not value:
            return value
            
        instance = self.instance
        query = Society.objects.filter(phone_number=value)
        
        # Exclude current instance if updating
        if instance is not None:
            query = query.exclude(id=instance.id)
        
        if query.exists():
            raise serializers.ValidationError("Society with this phone number already exists.")
        
        return value
    
    def validate_email(self, value):
        """Validate email is unique (case-insensitive, exclude current instance on update)"""
        if not value:
            return value
            
        instance = self.instance
        query = Society.objects.filter(email__iexact=value)
        
        # Exclude current instance if updating
        if instance is not None:
            query = query.exclude(id=instance.id)
        
        if query.exists():
            existing_society = query.first()
            raise serializers.ValidationError(
                f"Society with this email already exists as '{existing_society.email}'."
            )
        
        return value
    
    def validate_registration_number(self, value):
        """Validate registration number is unique (case-insensitive, exclude current instance on update)"""
        if not value:
            return value
            
        instance = self.instance
        query = Society.objects.filter(registration_number__iexact=value)
        
        # Exclude current instance if updating
        if instance is not None:
            query = query.exclude(id=instance.id)
        
        if query.exists():
            existing_society = query.first()
            raise serializers.ValidationError(
                f"Society with this registration number already exists as '{existing_society.registration_number}'."
            )
        
        return value
    
    def validate_website(self, value):
        """Validate website is unique (case-insensitive, exclude current instance on update)"""
        if not value:
            return value
            
        instance = self.instance
        query = Society.objects.filter(website__iexact=value)
        
        # Exclude current instance if updating
        if instance is not None:
            query = query.exclude(id=instance.id)
        
        if query.exists():
            existing_society = query.first()
            raise serializers.ValidationError(
                f"Society with this website already exists as '{existing_society.website}'."
            )
        
        return value

    def validate_admin_user_data(self, value):
        """Validate admin user data (case-insensitive for username and email)"""
        if not value:
            return value
            
        instance = self.instance
        
        # Get current primary admin if updating
        current_primary_admin = None
        if instance is not None:
            try:
                admin_relation = instance.admins.filter(is_primary=True).first()
                if admin_relation:
                    current_primary_admin = admin_relation.user
            except:
                pass
        
        # Check username uniqueness (case-insensitive)
        if 'username' in value and value['username']:
            username_query = CustomUser.objects.filter(username__iexact=value['username'])
            if current_primary_admin:
                username_query = username_query.exclude(id=current_primary_admin.id)
            if username_query.exists():
                existing_user = username_query.first()
                raise serializers.ValidationError({
                    "username": f"This username is already taken as '{existing_user.username}'."
                })
        
        # Check email uniqueness (case-insensitive)
        if 'email' in value and value['email']:
            email_query = CustomUser.objects.filter(email__iexact=value['email'])
            if current_primary_admin:
                email_query = email_query.exclude(id=current_primary_admin.id)
            if email_query.exists():
                existing_user = email_query.first()
                raise serializers.ValidationError({
                    "email": f"This email is already registered as '{existing_user.email}'."
                })
        
        # Check phone number uniqueness (exact match)
        if 'phone_number' in value and value['phone_number']:
            phone_query = CustomUser.objects.filter(phone_number=value['phone_number'])
            if current_primary_admin:
                phone_query = phone_query.exclude(id=current_primary_admin.id)
            if phone_query.exists():
                raise serializers.ValidationError({
                    "phone_number": "This phone number is already registered."
                })
        
        return value
    
    def get_society_admin_info(self, obj):
        try:
            admin = obj.admins.filter(is_primary=True).first()
            if admin:
                return {
                    'id': admin.user.id,
                    'username': admin.user.username,
                    'email': admin.user.email,
                    'full_name': admin.user.get_full_name(),
                    'phone_number': admin.user.phone_number,
                    'is_primary': admin.is_primary
                }
        except:
            pass
        return None
    
    def get_total_residents(self, obj):
        return obj.residents.filter(is_active=True).count()
    
    def get_total_services(self, obj):
        return obj.society_services.filter(is_active=True).count()
    
    @transaction.atomic
    def create(self, validated_data):
        """Create new society with primary admin"""
        admin_user_data = validated_data.pop('admin_user_data')
        
        # Create society
        society = Society.objects.create(**validated_data)
        
        # Create admin user
        admin_user = CustomUser.objects.create_user(
            username=admin_user_data['username'],
            email=admin_user_data['email'],
            first_name=admin_user_data.get('first_name', ''),
            last_name=admin_user_data.get('last_name', ''),
            phone_number=admin_user_data.get('phone_number'),
            user_type='society_admin',
            password=admin_user_data['password']
        )
        
        # Create society admin relationship
        SocietyAdmin.objects.create(
            user=admin_user,
            society=society,
            is_primary=True
        )
        
        return society
    
    @transaction.atomic
    def update(self, instance, validated_data):
        """Update society and optionally update primary admin"""
        admin_user_data = validated_data.pop('admin_user_data', None)
        
        # Update society fields
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        
        # Update primary admin if admin_user_data is provided
        if admin_user_data:
            admin_relation = instance.admins.filter(is_primary=True).first()
            
            if admin_relation:
                # Update existing primary admin
                admin_user = admin_relation.user
                
                # Only update fields that are provided
                if 'username' in admin_user_data:
                    admin_user.username = admin_user_data['username']
                if 'email' in admin_user_data:
                    admin_user.email = admin_user_data['email']
                if 'first_name' in admin_user_data:
                    admin_user.first_name = admin_user_data['first_name']
                if 'last_name' in admin_user_data:
                    admin_user.last_name = admin_user_data['last_name']
                if 'phone_number' in admin_user_data:
                    admin_user.phone_number = admin_user_data['phone_number']
                
                # Update password ONLY if provided and not empty
                if 'password' in admin_user_data and admin_user_data['password']:
                    admin_user.set_password(admin_user_data['password'])
                
                admin_user.save()
            else:
                # Create new primary admin if none exists
                # Password is required for creating new admin
                if 'password' not in admin_user_data or not admin_user_data['password']:
                    raise serializers.ValidationError({
                        'admin_user_data': {
                            'password': 'Password is required when creating a new admin.'
                        }
                    })
                
                admin_user = CustomUser.objects.create_user(
                    username=admin_user_data['username'],
                    email=admin_user_data['email'],
                    first_name=admin_user_data.get('first_name', ''),
                    last_name=admin_user_data.get('last_name', ''),
                    phone_number=admin_user_data.get('phone_number'),
                    user_type='society_admin',
                    password=admin_user_data['password']
                )
                
                SocietyAdmin.objects.create(
                    user=admin_user,
                    society=instance,
                    is_primary=True
                )
        
        return instance
    
class ResidentCreateSerializer(serializers.ModelSerializer):
    # Nested user fields
    username = serializers.CharField(write_only=True)
    email = serializers.EmailField(write_only=True)
    password = serializers.CharField(write_only=True, style={'input_type': 'password'})
    first_name = serializers.CharField(write_only=True, required=False)
    last_name = serializers.CharField(write_only=True, required=False)
    phone_number = serializers.CharField(write_only=True, required=False)
    
    # User details for response
    user = UserSerializer(read_only=True)
    
    class Meta:
        model = Resident
        fields = [
            'id', 'user', 'society', 'flat_number', 'tower', 'floor',
            'emergency_contact_name', 'emergency_contact_phone',
            'is_owner', 'move_in_date', 'created_at',
            # User fields
            'username', 'email', 'password', 'first_name', 'last_name', 'phone_number'
        ]
        read_only_fields = ['id', 'created_at']

    def validate_username(self, value):
        """Check if username already exists"""
        if CustomUser.objects.filter(username=value).exists():
            raise serializers.ValidationError("This username is already taken.")
        return value

    def validate_email(self, value):
        """Check if email already exists"""
        if CustomUser.objects.filter(email=value).exists():
            raise serializers.ValidationError("This email is already registered.")
        return value

    def validate_phone_number(self, value):
        """Check if phone number already exists"""
        if value and CustomUser.objects.filter(phone_number=value).exists():
            raise serializers.ValidationError("This phone number is already registered.")
        return value

    def validate_society(self, value):
        """Validate society access based on user role"""
        request = self.context.get('request')
        if not request:
            return value
        
        user = request.user
        
        # If society_admin, they can only create residents for their own society
        if hasattr(user, 'societyadmin'):
            admin_society = user.societyadmin.society
            if value != admin_society:
                raise serializers.ValidationError(
                    f"You can only create residents for your own society: {admin_society.name}"
                )
        
        # app_admin can create for any society (no restriction)
        
        return value

    def validate(self, data):
        """Cross-field validation"""
        # Check if flat is already occupied
        society = data.get('society')
        flat_number = data.get('flat_number')
        tower = data.get('tower')
        
        if Resident.objects.filter(
            society=society,
            flat_number=flat_number,
            tower=tower
        ).exists():
            raise serializers.ValidationError({
                'flat_number': f"Flat {flat_number} in {tower or 'this tower'} is already occupied in the society."
            })
        
        # Validate society exists and is active
        if not society.is_active:
            raise serializers.ValidationError({
                'society': "Cannot add residents to an inactive society."
            })
        
        return data

    def create(self, validated_data):
        # Extract user data
        username = validated_data.pop('username')
        email = validated_data.pop('email')
        password = validated_data.pop('password')
        first_name = validated_data.pop('first_name', '')
        last_name = validated_data.pop('last_name', '')
        phone_number = validated_data.pop('phone_number', '')
        
        # Create user
        user = CustomUser.objects.create(
            username=username,
            email=email,
            password=make_password(password),
            first_name=first_name,
            last_name=last_name,
            phone_number=phone_number,
            user_type='resident'
        )
        
        # Create resident
        resident = Resident.objects.create(user=user, **validated_data)
        return resident
    
class ResidentListSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    society_name = serializers.CharField(source='society.name', read_only=True)
    
    class Meta:
        model = Resident
        fields = [
            'id', 'user', 'society', 'society_name', 'flat_number', 
            'tower', 'floor', 'emergency_contact_name', 
            'emergency_contact_phone', 'is_owner', 'move_in_date', 'created_at'
        ]

class ResidentUpdateSerializer(serializers.ModelSerializer):
    # User fields for updating
    email = serializers.EmailField(required=False)
    first_name = serializers.CharField(required=False, allow_blank=True)
    last_name = serializers.CharField(required=False, allow_blank=True)
    phone_number = serializers.CharField(required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, required=False, style={'input_type': 'password'})
    
    
    # User details for response
    user = UserSerializer(read_only=True)
    class Meta:
        model = Resident
        fields = [
            'id', 'user', 'society', 'flat_number', 'tower', 'floor',
            'emergency_contact_name', 'emergency_contact_phone',
            'is_owner', 'move_in_date',
            # User fields
            'email', 'first_name', 'last_name', 'phone_number', 'password'
        ]
        read_only_fields = ['id', 'society']  # Society cannot be changed after creation
    
    def validate_email(self, value):
        """Check if email is already taken by another user"""
        if value:
            user = self.instance.user
            if CustomUser.objects.filter(email=value).exclude(id=user.id).exists():
                raise serializers.ValidationError("This email is already registered.")
        return value
    
    def validate_phone_number(self, value):
        """Check if phone number is already taken by another user"""
        if value:
            user = self.instance.user
            if CustomUser.objects.filter(phone_number=value).exclude(id=user.id).exists():
                raise serializers.ValidationError("This phone number is already registered.")
        return value

    def validate(self, data):
        # Check if flat change causes conflict
        instance = self.instance
        flat_number = data.get('flat_number', instance.flat_number)
        tower = data.get('tower', instance.tower)
        
        # Only validate if flat_number or tower is being changed
        if flat_number != instance.flat_number or tower != instance.tower:
            if Resident.objects.filter(
                society=instance.society,
                flat_number=flat_number,
                tower=tower
            ).exclude(id=instance.id).exists():
                raise serializers.ValidationError({
                    'flat_number': f"Flat {flat_number} in {tower or 'this tower'} is already occupied in the society."
                })
        
        return data

    def update(self, instance, validated_data):
        # Extract user fields
        user = instance.user
        email = validated_data.pop('email', None)
        first_name = validated_data.pop('first_name', None)
        last_name = validated_data.pop('last_name', None)
        phone_number = validated_data.pop('phone_number', None)
        password = validated_data.pop('password', None)
        
        # Update user fields if provided
        if email is not None:
            user.email = email
        if first_name is not None:
            user.first_name = first_name
        if last_name is not None:
            user.last_name = last_name
        if phone_number is not None:
            user.phone_number = phone_number
        if password is not None:
            user.password = make_password(password)
        
        user.save()
        
        # Update resident fields
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        
        instance.save()
        return instance


class SocietyServiceSerializer(serializers.ModelSerializer):
    service_name = serializers.CharField(source='service.name', read_only=True)
    service_sku = serializers.CharField(source='service.sku', read_only=True)
    category_name = serializers.CharField(source='service.category.name', read_only=True)
    created_by_name = serializers.CharField(source='created_by.get_full_name', read_only=True)
    
    class Meta:
        model = SocietyService
        fields = [
            'id', 'society', 'service', 'service_name', 'service_sku', 
            'category_name', 'is_active', 'created_by', 'created_by_name', 
            'created_at'
        ]
        read_only_fields = ['id', 'created_by', 'created_at']
    
    def validate(self, data):
        """Validate service assignment"""
        society = data.get('society')
        service = data.get('service')
        
        # Check if service is active
        if not service.is_active:
            raise serializers.ValidationError({
                'service': 'Cannot assign an inactive service to society'
            })
        
        # For update operations, check if trying to change society or service
        if self.instance:
            if society and society != self.instance.society:
                raise serializers.ValidationError({
                    'society': 'Cannot change society of an existing service assignment'
                })
            if service and service != self.instance.service:
                raise serializers.ValidationError({
                    'service': 'Cannot change service of an existing assignment'
                })
        
        return data


class VendorSerializer(serializers.ModelSerializer):
    # User-related fields (write_only for create)
    username = serializers.CharField(write_only=True, required=True)
    email = serializers.EmailField(write_only=True, required=True)
    password = serializers.CharField(write_only=True, required=True, style={'input_type': 'password'})
    first_name = serializers.CharField(write_only=True, required=True)
    last_name = serializers.CharField(write_only=True, required=True)
    phone_number = serializers.CharField(write_only=True, required=True)

    # Read-only user info
    user = serializers.SerializerMethodField(read_only=True)
    
    class Meta:
        model = Vendor
        fields = [
            # User fields
            'id', 'user', 'username', 'email', 'password', 'first_name', 'last_name', 'phone_number',
            # Vendor fields
            'registration_number', 'secondary_contact_phone', 'Emergency_contact_name', 
            'Emergency_contact_phone', 'address_line_1', 'address_line_2', 'city', 'state', 
            'pincode', 'years_of_experience', 'average_rating', 'is_active', 'created_by', 
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'user', 'created_by', 'created_at', 'updated_at', 'average_rating']
    
    def get_user(self, obj):
        """Return user info for read operations"""
        if obj.user:
            return {
                'id': obj.user.id,
                'username': obj.user.username,
                'email': obj.user.email,
                'first_name': obj.user.first_name,
                'last_name': obj.user.last_name,
                'phone_number': obj.user.phone_number,
                'user_type': obj.user.user_type
            }
        return None
    
    def validate_username(self, value):
        """Check if username already exists"""
        # Exclude current instance if updating
        queryset = CustomUser.objects.filter(username=value)
        if self.instance:
            queryset = queryset.exclude(pk=self.instance.user.pk)
        
        if queryset.exists():
            raise serializers.ValidationError("This username is already taken.")
        return value

    def validate_email(self, value):
        """Check if email already exists"""
        queryset = CustomUser.objects.filter(email=value)
        if self.instance:
            queryset = queryset.exclude(pk=self.instance.user.pk)
        
        if queryset.exists():
            raise serializers.ValidationError("This email is already registered.")
        return value

    def validate_phone_number(self, value):
        """Check if phone number already exists"""
        if value:
            queryset = CustomUser.objects.filter(phone_number=value)
            if self.instance:
                queryset = queryset.exclude(pk=self.instance.user.pk)
            
            if queryset.exists():
                raise serializers.ValidationError("This phone number is already registered.")
        return value
    
    def validate_secondary_contact_phone(self, value):
        """Validate secondary contact phone format"""
        if value and not self._is_valid_phone(value):
            raise serializers.ValidationError("Invalid phone number format.")
        return value
    
    def validate_Emergency_contact_phone(self, value):
        """Validate emergency contact phone format"""
        if value and not self._is_valid_phone(value):
            raise serializers.ValidationError("Invalid emergency contact phone format.")
        return value
    
    def validate_registration_number(self, value):
        """Ensure registration number is unique if provided"""
        if value:
            queryset = Vendor.objects.filter(registration_number=value)
            if self.instance:
                queryset = queryset.exclude(pk=self.instance.pk)
            
            if queryset.exists():
                raise serializers.ValidationError("Vendor with this registration number already exists")
        return value
    
    def validate_years_of_experience(self, value):
        """Validate years of experience is reasonable"""
        if value < 0:
            raise serializers.ValidationError("Years of experience cannot be negative")
        if value > 100:
            raise serializers.ValidationError("Years of experience seems unrealistic")
        return value
    
    def validate_pincode(self, value):
        """Validate pincode format"""
        if not value.isdigit() or len(value) != 6:
            raise serializers.ValidationError("Pincode must be 6 digits")
        return value
    
    def _is_valid_phone(self, phone):
        """Helper to validate phone format"""
        import re
        pattern = r'^\+?[0-9]{10,15}$'
        return re.match(pattern, phone.replace(' ', '').replace('-', '')) is not None
    
    def create(self, validated_data):
        """Create vendor with user"""
        # Extract user data
        username = validated_data.pop('username')
        email = validated_data.pop('email')
        password = validated_data.pop('password')
        first_name = validated_data.pop('first_name')
        last_name = validated_data.pop('last_name')
        phone_number = validated_data.pop('phone_number')
        
        # Remove created_by if it exists in validated_data (it will be passed from perform_create)
        created_by = validated_data.pop('created_by', None)        
        # Create user
        user = CustomUser.objects.create(
            username=username,
            email=email,
            password=make_password(password),
            first_name=first_name,
            last_name=last_name,
            phone_number=phone_number,
            user_type='vendor'
        )
        
        # Create vendor - created_by will be passed via serializer.save(created_by=...)
    # Create vendor
        vendor = Vendor.objects.create(
            user=user,
            created_by=created_by,
            **validated_data
        )

        return vendor

def update(self, instance, validated_data):
        """Update vendor and optionally user"""
        # Handle user fields separately
        user_fields = {
            'email': validated_data.pop('email', None),
            'first_name': validated_data.pop('first_name', None),
            'last_name': validated_data.pop('last_name', None),
            'phone_number': validated_data.pop('phone_number', None),
        }
        
        # Update user if any user fields provided
        user = instance.user
        for field, value in user_fields.items():
            if value is not None:
                setattr(user, field, value)
        user.save()
        
        # Update vendor fields
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        
        # Run full_clean for model validation
        try:
            instance.full_clean()
            instance.save()
        except DjangoValidationError as e:
            raise serializers.ValidationError(e.message_dict)
        
        return instance
        
class VendorServiceSerializer(serializers.ModelSerializer):
    service_name = serializers.CharField(source='service.name', read_only=True)
    service_sku = serializers.CharField(source='service.sku', read_only=True)
    category_name = serializers.CharField(source='service.category.name', read_only=True)
    
    class Meta:
        model = VendorService
        fields = [
            'id', 'vendor', 'service', 'service_name', 'service_sku',
            'category_name', 'is_available', 
            'custom_description', 'created_at'
        ]
        read_only_fields = ['id', 'created_at']


from rest_framework import serializers
from .models import (
    Notice, NoticeCategory, NoticeView, NoticeReaction,
    Society, Resident, CustomUser
)
from django.utils import timezone


class NoticeCategorySerializer(serializers.ModelSerializer):
    """Serializer for Notice Categories"""
    
    created_by_name = serializers.CharField(source='created_by.get_full_name', read_only=True)
    notice_count = serializers.SerializerMethodField()
    
    class Meta:
        model = NoticeCategory
        fields = [
            'id', 'name', 'society', 'icon', 'color', 'is_active',
            'created_by', 'created_by_name', 'notice_count',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_by', 'created_at', 'updated_at']
    
    def get_notice_count(self, obj):
        """Get count of active notices in this category"""
        return obj.notices.filter(
            is_published=True,
            expiry_date__gte=timezone.now().date()
        ).count()
    
    def validate(self, data):
        """Validate category data"""
        request = self.context.get('request')
        society = data.get('society')
        
        # Check if user has permission to manage this society
        if request and request.user.user_type == 'society_admin':
            if not hasattr(request.user, 'societyadmin'):
                raise serializers.ValidationError("User is not a society admin")
            if request.user.societyadmin.society != society:
                raise serializers.ValidationError("You can only create categories for your society")
        
        return data
    
    def create(self, validated_data):
        validated_data['created_by'] = self.context['request'].user
        return super().create(validated_data)


class NoticeListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for notice list view"""
    
    category_name = serializers.CharField(source='category.name', read_only=True)
    category_color = serializers.CharField(source='category.color', read_only=True)
    society_name = serializers.CharField(source='society.name', read_only=True)
    created_by_name = serializers.CharField(source='created_by.get_full_name', read_only=True)
    
    is_active = serializers.ReadOnlyField()
    is_expired = serializers.ReadOnlyField()
    is_new = serializers.ReadOnlyField()
    days_until_expiry = serializers.ReadOnlyField()
    
    # For residents - check if they've viewed/read
    is_viewed = serializers.SerializerMethodField()
    is_read = serializers.SerializerMethodField()
    
    class Meta:
        model = Notice
        fields = [
            'id', 'notice_number', 'society', 'society_name',
            'category', 'category_name', 'category_color',
            'title','content', 'priority',
            'publish_date', 'expiry_date',
            'is_published', 'is_pinned',
            'image', 'view_count',
            'created_by', 'created_by_name',
            'created_at', 'updated_at',
            'is_active', 'is_expired', 'is_new', 'days_until_expiry',
            'is_viewed', 'is_read'
        ]
    
    def get_is_viewed(self, obj):
        """Check if current user (resident) has viewed this notice"""
        request = self.context.get('request')
        if request and request.user.user_type == 'resident':
            if hasattr(request.user, 'resident'):
                return NoticeView.objects.filter(
                    notice=obj,
                    resident=request.user.resident
                ).exists()
        return None
    
    def get_is_read(self, obj):
        """Check if current user (resident) has marked as read"""
        request = self.context.get('request')
        if request and request.user.user_type == 'resident':
            if hasattr(request.user, 'resident'):
                view = NoticeView.objects.filter(
                    notice=obj,
                    resident=request.user.resident
                ).first()
                return view.is_read if view else False
        return None


class NoticeDetailSerializer(serializers.ModelSerializer):
    """Detailed serializer for notice detail view"""
    
    category_name = serializers.CharField(source='category.name', read_only=True)
    category_color = serializers.CharField(source='category.color', read_only=True)
    category_icon = serializers.CharField(source='category.icon', read_only=True)
    society_name = serializers.CharField(source='society.name', read_only=True)
    created_by_name = serializers.CharField(source='created_by.get_full_name', read_only=True)
    created_by_email = serializers.EmailField(source='created_by.email', read_only=True)
    
    is_active = serializers.ReadOnlyField()
    is_expired = serializers.ReadOnlyField()
    is_new = serializers.ReadOnlyField()
    is_upcoming = serializers.ReadOnlyField()
    days_until_expiry = serializers.ReadOnlyField()
    
    # Engagement stats
    total_views = serializers.SerializerMethodField()
    total_reactions = serializers.SerializerMethodField()
    reaction_breakdown = serializers.SerializerMethodField()
    
    # For residents
    user_reaction = serializers.SerializerMethodField()
    is_viewed = serializers.SerializerMethodField()
    is_read = serializers.SerializerMethodField()
    viewed_at = serializers.SerializerMethodField()
    
    class Meta:
        model = Notice
        fields = [
            'id', 'notice_number', 'society', 'society_name',
            'category', 'category_name', 'category_color', 'category_icon',
            'title', 'content', 'priority',
            'publish_date', 'expiry_date',
            'is_published', 'is_pinned',
            'attachment_1', 'attachment_2', 'attachment_3',
            'image',
            'contact_person', 'contact_phone', 'contact_email',
            'view_count',
            'created_by', 'created_by_name', 'created_by_email',
            'created_at', 'updated_at',
            'is_active', 'is_expired', 'is_new', 'is_upcoming', 'days_until_expiry',
            'total_views', 'total_reactions', 'reaction_breakdown',
            'user_reaction', 'is_viewed', 'is_read', 'viewed_at'
        ]
        read_only_fields = [
            'id', 'notice_number', 'view_count',
            'created_by', 'created_at', 'updated_at'
        ]
    
    def get_total_views(self, obj):
        """Get total unique viewers"""
        return obj.notice_views.count()
    
    def get_total_reactions(self, obj):
        """Get total reactions count"""
        return obj.reactions.count()
    
    def get_reaction_breakdown(self, obj):
        """Get breakdown of reactions by type"""
        from django.db.models import Count
        reactions = obj.reactions.values('reaction_type').annotate(
            count=Count('id')
        )
        return {r['reaction_type']: r['count'] for r in reactions}
    
    def get_user_reaction(self, obj):
        """Get current user's reaction if any"""
        request = self.context.get('request')
        if request and request.user.user_type == 'resident':
            if hasattr(request.user, 'resident'):
                reaction = obj.reactions.filter(
                    resident=request.user.resident
                ).first()
                return reaction.reaction_type if reaction else None
        return None
    
    def get_is_viewed(self, obj):
        """Check if current user has viewed"""
        request = self.context.get('request')
        if request and request.user.user_type == 'resident':
            if hasattr(request.user, 'resident'):
                return NoticeView.objects.filter(
                    notice=obj,
                    resident=request.user.resident
                ).exists()
        return None
    
    def get_is_read(self, obj):
        """Check if current user has marked as read"""
        request = self.context.get('request')
        if request and request.user.user_type == 'resident':
            if hasattr(request.user, 'resident'):
                view = NoticeView.objects.filter(
                    notice=obj,
                    resident=request.user.resident
                ).first()
                return view.is_read if view else False
        return None
    
    def get_viewed_at(self, obj):
        """Get when user viewed the notice"""
        request = self.context.get('request')
        if request and request.user.user_type == 'resident':
            if hasattr(request.user, 'resident'):
                view = NoticeView.objects.filter(
                    notice=obj,
                    resident=request.user.resident
                ).first()
                return view.viewed_at if view else None
        return None


class NoticeCreateUpdateSerializer(serializers.ModelSerializer):
    """Serializer for creating and updating notices"""
    
    # Make society optional for society admins (will be auto-filled)
    society = serializers.PrimaryKeyRelatedField(
        queryset=Society.objects.all(),
        required=False
    )
    category = serializers.PrimaryKeyRelatedField(
        queryset=NoticeCategory.objects.all(),
        required=True  
    )
    
    priority = serializers.ChoiceField(
        choices=Notice.PRIORITY_CHOICES,  
        required=True  
    )
    
    is_published = serializers.BooleanField(default=True)

    class Meta:
        model = Notice
        fields = [
            'id', 'society', 'category',
            'title', 'content', 'priority',
            'publish_date', 'expiry_date',
            'is_published', 'is_pinned',
            'attachment_1', 'attachment_2', 'attachment_3',
            'image',
            'contact_person', 'contact_phone', 'contact_email',
        ]
        read_only_fields = ['id']
      
    
    def validate(self, data):
        """Validate notice data"""
        request = self.context.get('request')
        
        # Get society - if not provided and user is society_admin, use their society
        print("hi")
        print("user", request.user.user_type)
        if request and request.user.user_type not in ['society_admin', 'app_admin']:
            raise serializers.ValidationError("Only society admins and app admins can create notices")
        if request and request.user.user_type == 'society_admin':
            if not hasattr(request.user, 'society_admin'):
                raise serializers.ValidationError("User is not a society admin")
            # Auto-set society for society admin if not provided
            society = data.get('society') or request.user.society_admin.society
            data['society'] = society
            
            # Verify they can only create for their society
            if data.get('society') != request.user.society_admin.society:
                raise serializers.ValidationError("You can only create notices for your society")
        else:
            society = data.get('society')
            if not society:
                raise serializers.ValidationError({'society': 'This field is required for app admin'})
        
        # Set default publish_date if not provided
        if 'publish_date' not in data or data['publish_date'] is None:
            data['publish_date'] = timezone.now().date()
        
        # Validate dates
        publish_date = data.get('publish_date')
        expiry_date = data.get('expiry_date')
        
        if not expiry_date:
            raise serializers.ValidationError({'expiry_date': 'This field is required'})
        
        if expiry_date and publish_date and expiry_date < publish_date:
            raise serializers.ValidationError({
                'expiry_date': 'Expiry date cannot be before publish date'
            })
        
        # Validate category belongs to society
        category = data.get('category')
        if category and category.society != society:
            raise serializers.ValidationError({
                'category': 'Category must belong to the same society'
            })

        
        return data
    
    def create(self, validated_data):
        validated_data['created_by'] = self.context['request'].user
        return super().create(validated_data)


class NoticeReactionSerializer(serializers.ModelSerializer):
    """Serializer for notice reactions"""
    
    resident_name = serializers.CharField(source='resident.user.get_full_name', read_only=True)
    
    class Meta:
        model = NoticeReaction
        fields = ['id', 'notice', 'resident', 'resident_name', 'reaction_type', 'created_at']
        read_only_fields = ['id', 'resident', 'created_at']
    
    def validate(self, data):
        """Ensure resident can only react to notices in their society"""
        request = self.context.get('request')
        notice = data.get('notice')
        
        if request and hasattr(request.user, 'resident'):
            resident = request.user.resident
            if notice.society != resident.society:
                raise serializers.ValidationError("You can only react to notices in your society")
        
        return data
    
    def create(self, validated_data):
        request = self.context['request']
        if hasattr(request.user, 'resident'):
            validated_data['resident'] = request.user.resident
        return super().create(validated_data)


class NoticeViewSerializer(serializers.ModelSerializer):
    """Serializer for tracking notice views"""
    
    resident_name = serializers.CharField(source='resident.user.get_full_name', read_only=True)
    resident_flat = serializers.CharField(source='resident.flat_number', read_only=True)
    
    class Meta:
        model = NoticeView
        fields = [
            'id', 'notice', 'resident', 'resident_name', 'resident_flat',
            'viewed_at', 'is_read', 'read_at'
        ]
        read_only_fields = ['id', 'resident', 'viewed_at', 'read_at']



class DocumentTemplateSerializer(serializers.ModelSerializer):
    """Serializer for DocumentTemplate"""
    
    created_by_name = serializers.CharField(
        source='created_by.get_full_name',
        read_only=True
    )
    society_name = serializers.CharField(
        source='society.name',
        read_only=True
    )
    assigned_residents_count = serializers.SerializerMethodField()
    pending_uploads_count = serializers.SerializerMethodField()
    
    class Meta:
        model = DocumentTemplate
        fields = [
            'id', 'name', 'description',
            'is_mandatory', 'due_days', 'has_expiry',
            'allowed_file_types', 'max_file_size_mb',
            'society', 'society_name', 'is_active',
            'created_by', 'created_by_name',
            'created_at', 'updated_at',
            'assigned_residents_count', 'pending_uploads_count'
        ]
        read_only_fields = ['created_by', 'created_at', 'updated_at', 'society']
    
    def get_assigned_residents_count(self, obj):
        """Count of residents with this document assigned"""
        return obj.resident_documents.count()
    
    def get_pending_uploads_count(self, obj):
        """Count of pending uploads for this template"""
        return obj.resident_documents.filter(
            status='pending_upload'
        ).count()
    
    def validate_name(self, value):
        """Ensure unique name per society"""
        society = self.context.get('society')
        instance = self.instance
        
        if society:
            qs = DocumentTemplate.objects.filter(
                society=society,
                name__iexact=value
            )
            if instance:
                qs = qs.exclude(pk=instance.pk)
            
            if qs.exists():
                raise serializers.ValidationError(
                    f"Document template '{value}' already exists in this society."
                )
        
        return value
    
    def validate_due_days(self, value):
        """Ensure due_days is positive"""
        if value < 1:
            raise serializers.ValidationError(
                "Due days must be at least 1 day."
            )
        return value


class DocumentVersionSerializer(serializers.ModelSerializer):
    """Serializer for DocumentVersion"""
    
    uploaded_by_name = serializers.CharField(
        source='uploaded_by.get_full_name',
        read_only=True
    )
    file_url = serializers.SerializerMethodField()
    
    class Meta:
        model = DocumentVersion
        fields = [
            'id', 'version_number', 'file', 'file_url',
            'file_name', 'file_size_mb',
            'uploaded_by', 'uploaded_by_name', 'uploaded_at',
            'status_at_upload', 'was_approved', 'was_rejected',
            'rejection_reason', 'upload_notes'
        ]
        read_only_fields = [
            'version_number', 'uploaded_by', 'uploaded_at',
            'file_name', 'file_size_mb'
        ]
    
    def get_file_url(self, obj):
        """Get absolute URL for file"""
        request = self.context.get('request')
        if obj.file and request:
            return request.build_absolute_uri(obj.file.url)
        return None


class DocumentStatusLogSerializer(serializers.ModelSerializer):
    """Serializer for DocumentStatusLog"""
    
    changed_by_name = serializers.CharField(
        source='changed_by.get_full_name',
        read_only=True
    )
    
    class Meta:
        model = DocumentStatusLog
        fields = [
            'id', 'old_status', 'new_status',
            'changed_by', 'changed_by_name',
            'reason', 'notes', 'created_at'
        ]
        read_only_fields = ['created_at']


class ResidentDocumentListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for listing documents"""
    
    template_name = serializers.CharField(source='template.name', read_only=True)

    template_has_expiry = serializers.BooleanField(
        source='template.has_expiry',
        read_only=True
    )
    resident_name = serializers.CharField(
        source='resident.user.get_full_name',
        read_only=True
    )
    flat_number = serializers.CharField(
        source='resident.flat_number',
        read_only=True
    )
    is_overdue = serializers.BooleanField(read_only=True)
    is_expiring_soon = serializers.SerializerMethodField()
    days_until_due = serializers.SerializerMethodField()
    days_until_expiry = serializers.SerializerMethodField()
    file_url = serializers.SerializerMethodField()
    file_name = serializers.SerializerMethodField()
    file_size_mb = serializers.FloatField(read_only=True)
    allowed_extensions = serializers.SerializerMethodField() 
    
    class Meta:
        model = ResidentDocument
        fields = [
            'id', 'resident', 'resident_name', 'flat_number',
            'template', 'template_name',
            'template_has_expiry', 'status', 'uploaded_at',
            'calculated_due_date', 'expiry_date',
            'is_overdue', 'is_expiring_soon',
            'days_until_due', 'days_until_expiry',
            'assigned_at', 'is_auto_assigned','file_url', 'file_name', 'file_size_mb','allowed_extensions'
        ]
    
    def get_is_expiring_soon(self, obj):
        """Check if expiring within 30 days"""
        return obj.is_expiring_soon(days=30)
    
    def get_days_until_due(self, obj):
        """Get days remaining until due"""
        return obj.days_until_due()
    
    def get_days_until_expiry(self, obj):
        """Get days remaining until expiry"""
        return obj.days_until_expiry()
    
    def get_file_url(self, obj):
        """Get absolute URL for file"""
        request = self.context.get('request')
        if obj.file and request:
            return request.build_absolute_uri(obj.file.url)
        return None
    
    def get_file_name(self, obj):
        """Get absolute name for file"""
        request = self.context.get('request')
        if obj.file and request:
            return request.build_absolute_uri(obj.file.name)
        return None
    def get_allowed_extensions(self, obj):
        """Return allowed file extensions from related template"""
        return obj.template.get_allowed_extensions() if obj.template else []


class ResidentDocumentDetailSerializer(serializers.ModelSerializer):
    """Detailed serializer for document with all information"""
    
    template_name = serializers.CharField(source='template.name', read_only=True)
    template_description = serializers.CharField(
        source='template.description',
        read_only=True
    )
    template_has_expiry = serializers.BooleanField(
        source='template.has_expiry',
        read_only=True
    )
    template_due_days = serializers.IntegerField(
        source='template.due_days',
        read_only=True
    )
    resident_name = serializers.CharField(
        source='resident.user.get_full_name',
        read_only=True
    )
    flat_number = serializers.CharField(
        source='resident.flat_number',
        read_only=True
    )
    assigned_by_name = serializers.CharField(
        source='assigned_by.get_full_name',
        read_only=True
    )
    reviewed_by_name = serializers.CharField(
        source='reviewed_by.get_full_name',
        read_only=True
    )
    file_url = serializers.SerializerMethodField()
    versions = DocumentVersionSerializer(many=True, read_only=True)
    status_logs = DocumentStatusLogSerializer(many=True, read_only=True)
    can_upload = serializers.BooleanField(read_only=True)
    can_delete = serializers.BooleanField(read_only=True)
    is_overdue = serializers.BooleanField(read_only=True)
    is_expiring_soon = serializers.SerializerMethodField()
    days_until_due = serializers.SerializerMethodField()
    days_until_expiry = serializers.SerializerMethodField()
    
    
    class Meta:
        model = ResidentDocument
        fields = [
            'id', 'resident', 'resident_name', 'flat_number',
            'template', 'template_name',
            'template_description', 'template_has_expiry',
            'template_due_days', 'society',
            'assigned_by', 'assigned_by_name', 'assigned_at',
            'is_auto_assigned', 'file', 'file_url',
            'file_name', 'file_size_mb', 'uploaded_at',
            'status', 'calculated_due_date', 'expiry_date',
            'reviewed_by', 'reviewed_by_name', 'reviewed_at',
            'approved_by', 'approved_at',
            'rejected_by', 'rejected_at', 'rejected_reason',
            'admin_notes', 'resident_notes',
            'can_upload', 'can_delete', 'is_overdue', 'is_expiring_soon',
            'days_until_due', 'days_until_expiry',
            'versions', 'status_logs',
            'created_at', 'updated_at','allowed_extensions'
        ]
        read_only_fields = [
            'assigned_by', 'assigned_at', 'uploaded_at', 'calculated_due_date',
            'reviewed_by', 'reviewed_at', 'approved_by', 'approved_at',
            'rejected_by', 'rejected_at', 'created_at', 'updated_at'
        ]
    
    def get_file_url(self, obj):
        """Get absolute URL for file"""
        request = self.context.get('request')
        if obj.file and request:
            return request.build_absolute_uri(obj.file.url)
        return None
    
    def get_is_expiring_soon(self, obj):
        """Check if expiring within 30 days"""
        return obj.is_expiring_soon(days=30)
    
    def get_days_until_due(self, obj):
        """Get days remaining until due"""
        return obj.days_until_due()
    
    def get_days_until_expiry(self, obj):
        """Get days remaining until expiry"""
        return obj.days_until_expiry()


class DocumentUploadSerializer(serializers.ModelSerializer):
    """Serializer for uploading documents"""
    
    class Meta:
        model = ResidentDocument
        fields = ['id', 'file', 'expiry_date', 'resident_notes']
    
    def validate_file(self, value):
        """Validate file type and size"""
        document = self.instance
        template = document.template
        
        # Check file extension
        file_ext = value.name.split('.')[-1].lower()
        allowed_exts = template.get_allowed_extensions()
        
        if file_ext not in allowed_exts:
            raise serializers.ValidationError(
                f"File type '.{file_ext}' not allowed. "
                f"Allowed types: {', '.join(allowed_exts)}"
            )
        
        # Check file size
        file_size_mb = value.size / (1024 * 1024)
        if file_size_mb > template.max_file_size_mb:
            raise serializers.ValidationError(
                f"File size ({file_size_mb:.2f}MB) exceeds maximum "
                f"allowed size ({template.max_file_size_mb}MB)."
            )
        
        return value
    
    def validate_expiry_date(self, value):
        """Validate expiry date if required"""
        document = self.instance
        template = document.template
        
        # If template requires expiry, it must be provided
        if template.has_expiry and not value:
            raise serializers.ValidationError(
                "Expiry date is required for this document type."
            )
        
        # Expiry date must be in the future
        if value and value <= timezone.now().date():
            raise serializers.ValidationError(
                "Expiry date must be in the future."
            )
        
        return value
    
    def validate(self, data):
        """Ensure document can be uploaded"""
        document = self.instance
        
        if not document.can_upload():
            raise serializers.ValidationError(
                f"Cannot upload document in '{document.status}' status. "
                "Only documents in 'pending_upload', 'rejected', or 'expired' "
                "status can be uploaded."
            )
        
        # If template requires expiry and file is provided, expiry_date is required
        if document.template.has_expiry and data.get('file'):
            if not data.get('expiry_date'):
                raise serializers.ValidationError({
                    'expiry_date': 'Expiry date is required for this document type.'
                })
        
        return data
    
    def update(self, instance, validated_data):
        """Handle file upload and create version"""
        from .models import DocumentVersion, DocumentStatusLog
        
        # Update the document
        instance.file = validated_data.get('file', instance.file)
        instance.expiry_date = validated_data.get('expiry_date', instance.expiry_date)
        instance.resident_notes = validated_data.get(
            'resident_notes',
            instance.resident_notes
        )
        instance.uploaded_at = timezone.now()
        
        old_status = instance.status
        instance.status = 'under_review'
        instance.save()
        
        # Create version entry
        version_number = instance.versions.count() + 1
        DocumentVersion.objects.create(
            resident_document=instance,
            version_number=version_number,
            file=instance.file,
            uploaded_by=self.context['request'].user,
            status_at_upload=instance.status,
            upload_notes=instance.resident_notes
        )
        
        # Create status log
        DocumentStatusLog.objects.create(
            resident_document=instance,
            old_status=old_status,
            new_status='under_review',
            changed_by=self.context['request'].user,
            notes=f"Document uploaded by resident. Expiry date: {instance.expiry_date or 'N/A'}"
        )
        
        return instance


class DocumentReviewSerializer(serializers.Serializer):
    """Serializer for approving/rejecting documents"""
    
    action = serializers.ChoiceField(choices=['approve', 'reject'])
    reason = serializers.CharField(
        required=False,
        allow_blank=True,
        help_text="Required for rejection"
    )
    admin_notes = serializers.CharField(
        required=False,
        allow_blank=True
    )
    
    def validate(self, data):
        """Ensure reason is provided for rejection"""
        if data['action'] == 'reject' and not data.get('reason'):
            raise serializers.ValidationError({
                'reason': 'Rejection reason is required.'
            })
        return data


class DocumentAssignmentSerializer(serializers.Serializer):
    """Serializer for assigning/unassigning documents"""
    
    resident_ids = serializers.ListField(
        child=serializers.IntegerField(),
        help_text="List of resident IDs to assign/unassign"
    )
    assign = serializers.BooleanField(
        default=True,
        help_text="True to assign, False to unassign"
    )
    
    def validate_resident_ids(self, value):
        """Ensure residents exist and belong to same society"""
        template = self.context.get('template')
        society = template.society
        
        residents = Resident.objects.filter(
            id__in=value,
            society=society,
            is_active=True
        )
        
        if residents.count() != len(value):
            raise serializers.ValidationError(
                "Some resident IDs are invalid or don't belong to this society."
            )
        
        return value
    
    def validate(self, data):
        """Additional validation"""
        template = self.context.get('template')
        
        # Cannot unassign mandatory documents
        if not data['assign'] and template.is_mandatory:
            raise serializers.ValidationError({
                'assign': 'Cannot unassign mandatory documents.'
            })
        
        return data


class DocumentNotificationSerializer(serializers.ModelSerializer):
    """Serializer for DocumentNotification"""
    
    resident_name = serializers.CharField(
        source='resident_document.resident.user.get_full_name',
        read_only=True
    )
    document_name = serializers.CharField(
        source='resident_document.template.name',
        read_only=True
    )
    
    class Meta:
        model = DocumentNotification
        fields = [
            'id', 'notification_type', 'title', 'message',
            'resident_name', 'document_name',
            'is_read', 'read_at', 'created_at'
        ]
        read_only_fields = ['created_at', 'read_at']


class DocumentStatisticsSerializer(serializers.Serializer):
    """Serializer for document statistics"""
    
    total_documents = serializers.IntegerField()
    pending_upload = serializers.IntegerField()
    under_review = serializers.IntegerField()
    approved = serializers.IntegerField()
    rejected = serializers.IntegerField()
    expired = serializers.IntegerField()
    overdue = serializers.IntegerField()
    expiring_soon = serializers.IntegerField()