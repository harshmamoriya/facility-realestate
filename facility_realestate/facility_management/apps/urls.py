# society_mgmt/apps/urls.py

from django.urls import path, include
from . import views
from rest_framework.routers import SimpleRouter
from rest_framework_simplejwt.views import TokenRefreshView, TokenVerifyView



router = SimpleRouter()
router.register(r'notice/categories', views.NoticeCategoryViewSet, basename='notice-category')
router.register(r'notice/notices', views.NoticeViewSet, basename='notice')
router.register(r'societyadmin/documents', views.DocumentTemplateViewSet, basename='admin-documents')
router.register(r'resident/documents', views.ResidentDocumentViewSet, basename='resident-documents')
router.register(r'document-notifications', views.DocumentNotificationViewSet, basename='document-notifications')




urlpatterns = [
    path('', include(router.urls)),

    # auth
    path('auth/login/', views.login_user, name='login'),
    path("auth/logout/", views.logout_user, name="logout"),
    path('auth/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('auth/token/verify/', TokenVerifyView.as_view(), name='token_verify'),
    path('auth/user/profile/', views.get_user_profile, name='user_profile'),
    path('vendor_dashboard/', views.vendor_dashboard, name='vendor_dashboard'),
    


    path('admin/service/check-sku/', views.check_sku_availability, name='check-sku'),

    # dashbaord
    path('dashboard/app-admin/', views.app_admin_dashboard, name='app_admin_dashboard'),
    path('admin/service-view/', views.ServiceViewAll, name='service_view'),
    path('admin/society-view/', views.SocietyViewAll, name='society_view'),
    path('admin/vendors-view/', views.VendorsViewAll, name='vendors_view'),
    path('dashboard/resident/', views.resident_dashboard, name='resident_dashboard'),
    path('resident/resident_service_view/', views.ResidentServiceView, name='resident_service_view'),
    path('dashboard/society-admin/', views.societyadmin_dashboard, name='society-admin_dashboard'),
#     path('dashboard/resident/', views.resident_dashboard, name='resident_dashboard'),
    path('socityadmin/resident-view/', views.SAResidentViewAll, name='resident_view'),
    path('societyadmin/complaint_view/', views.SAComplaintView, name='complaint_view'),
    path('societyadmin/doc_view/', views.SADocView, name='doc_view'),
    path('admin/reports-view/', views.ReportsView, name='reports_view'),   

    # app-amdin 
    path('admin/societies/create-with-admin/', views.SocietyListCreateWithAdminView.as_view(), name='create_society_with_admin'), #get and post
    path('admin/socities/society-detail/<int:pk>/', views.SocietyDetailView.as_view(), name='society-detail'), #get, put, delete
    path('admin/service/categories/', views.ServiceCategoryListCreateView.as_view(), name='category-list-create'),
    path('admin/service/categories/<int:pk>/', views.ServiceCategoryDetailView.as_view(), name='category-detail'),
    path('admin/service/get-create-service/', views.ServiceListCreateView.as_view(), name='sget-create-service'),
    path('admin/service/detail-services/<int:pk>/', views.ServiceDetailView.as_view(), name='service-detail'),
    path('admin/societies/<int:society_id>/services/', views.SocietyServiceListView.as_view(), name='society-services-list'),
    path('admin/societies/<int:society_id>/services/<int:service_id>/assign/', views.SocietyServiceAssignView.as_view(), name='society-service-assign'),
    path('admin/vendors/', views.VendorListCreateView.as_view(), name='vendor-list-create'),
    path('admin/vendors/<int:pk>/', views.VendorDetailView.as_view(), name='vendor-detail'),
    path('admin/vendors/<int:pk>/update/', views.VendorUpdateView.as_view(), name='vendor-update'),
    path('admin/vendors/<int:pk>/deactivate/', views.VendorDeactivateView.as_view(), name='vendor-deactivate'),
    path('admin/vendors/<int:pk>/activate/', views.VendorActivateView.as_view(), name='vendor-activate'),
    path('admin/vendors/<int:pk>/delete/', views.VendorDeleteView.as_view(), name='vendor-delete'),
    path('admin/vendors/<int:pk>/status/', views.VendorStatusUpdateView.as_view(), name='vendor-status-update'),
    path('admin/vendors/<int:vendor_id>/services/', 
         views.VendorServiceListView.as_view(), 
         name='vendor-services-list'),
    
    path('admin/vendors/<int:vendor_id>/services/assign/', 
         views.VendorServiceAssignView.as_view(), 
         name='vendor-service-assign'),
    
    path('admin/vendors/<int:vendor_id>/services/<int:service_id>/', 
         views.VendorServiceRemoveView.as_view(), 
         name='vendor-service-remove'),


    # society-admin api's
    path('society-admin/residents/', views.ResidentListView.as_view(), name='resident-list'),
    path('app-admin/residents/create/', views.ResidentCreateView.as_view(), name='resident-create'),
    path('app-admin/residents/<int:pk>/', views.ResidentDetailView.as_view(), name='resident-detail'),
    path('app-admin/residents/<int:pk>/update/', views.ResidentUpdateView.as_view(), name='resident-update'),
    path('app-admin/residents/<int:pk>/delete/', views.ResidentDeleteView.as_view(), name='resident-delete'),
    path('society-admin/complaint-category/', views.ComplaintCategoryListCreateView.as_view(), name='complaint-category'),
    path('society-admin/complaint-category/<int:pk>/', views.ComplaintCategoryDetailView.as_view(), name='complaint-category-detail'),
    path('society-admin/complaints/approve/<int:pk>/', views.ComplaintApproveRejectView.as_view(), name='complaint-approve-reject'),
     # path('notice-catgeory/', views.NoticeCategoryViewSet, name='notice-catgeory'),


    # ========================================================================================================
    # resident level
    # ========================================================================================================
    
     path('admin/time-slot-config/', 
         views.GlobalTimeSlotConfigCreateView.as_view(), 
         name='time-slot-config-create'),
    
    path('admin/time-slot-config/active/', 
         views.GlobalTimeSlotConfigDetailView.as_view(), 
         name='time-slot-config-active'),
    
    path('resident/available-slots/', 
         views.get_available_time_slots, 
         name='available-slots'),

    path('resident/requests/create/', views.CreateServiceRequestWithBookingView.as_view(), name='resident-service-request-create'),
    path('resident/requests/pending/', views.PendingServiceRequestListView.as_view(), name='resident-service-request-pending'),
    path('resident/requests/completed/', views.CompletedServiceRequestListView.as_view(), name='resident-service-request-completed'),
    path('vendor/pending-request/', views.vendor_pending_requests, name='vendor-pending-request'),
    path('vendor/respond-booking/', views.vendor_respond_to_booking, name='vendor-respond-booking'),
    path('vendor/complete-cancel-booking/', views.complete_or_cancel_booking, name='vendor-complete-cancel-booking'),
    path('resident/requests/update/<int:pk>/', views.UpdateServiceRequestView.as_view(), name='resident-requests-update'),
    path('resident/requests/cancel/<int:pk>/', views.DeleteServiceRequestView.as_view(), name='resident-requests-cancel'),
    path('resident/complaints/', views.ComplaintListCreateView.as_view(), name='resident-complaint-create-list'),
    path('resident/complaints/<int:pk>/', views.ComplaintDetailView.as_view(), name='resident-complaint-detail'),
    path('resident/complaint/<int:complaint_pk>/comments/',views.ComplaintCommentListCreateView.as_view(), name='resident-complaint-comment-create'),
    path('resident/complaint/<int:complaint_pk>/comment/<int:comment_pk>/',views.ComplaintCommentDetailView.as_view(), name='resident-complaint-comment-detail'),

# Amenities.....
#     path('societyadmin/aminities/create/',views.ami_name.as_view(), name='amemity-create'),
# path('societyadmin/aminities/<int:id>/update/',views.ami_name.as_view(), name='amemity-update'),

]
#