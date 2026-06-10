# utils.py
from django.utils import timezone
from datetime import timedelta
from .models import DocumentNotification, ResidentDocument


def create_document_notification(
    resident_document,
    notification_type,
    recipient,
    custom_message=None
):
    """
    Create a notification for document-related events.
    
    Args:
        resident_document: ResidentDocument instance
        notification_type: Type of notification
        recipient: User who will receive notification
        custom_message: Optional custom message
    """
    
    # Define titles and messages for each type
    notification_templates = {
        'assignment': {
            'title': 'New Document Assigned',
            'message': f'You have been assigned a new document: {resident_document.template.name}. '
                      f'Please upload it by {resident_document.calculated_due_date}.'
        },
        'due_reminder': {
            'title': 'Document Due Soon',
            'message': f'Reminder: {resident_document.template.name} is due on '
                      f'{resident_document.calculated_due_date}. Please submit it before the deadline.'
        },
        'expiry_reminder': {
            'title': 'Document Expiring Soon',
            'message': f'Your {resident_document.template.name} will expire on '
                      f'{resident_document.expiry_date}. Please renew and upload a new version.'
        },
        'approved': {
            'title': 'Document Approved',
            'message': f'Your {resident_document.template.name} has been approved.'
        },
        'rejected': {
            'title': 'Document Rejected',
            'message': f'Your {resident_document.template.name} has been rejected. '
                      f'Reason: {resident_document.rejected_reason}. Please resubmit.'
        },
        'expired': {
            'title': 'Document Expired',
            'message': f'Your {resident_document.template.name} has expired. '
                      f'Please upload a new version.'
        },
    }
    
    template = notification_templates.get(notification_type, {})
    
    notification = DocumentNotification.objects.create(
        resident_document=resident_document,
        recipient=recipient,
        notification_type=notification_type,
        title=template.get('title', 'Document Update'),
        message=custom_message or template.get('message', 'Document status updated.')
    )
    
    return notification


def check_and_mark_expired_documents():
    """
    Check all approved documents and mark expired ones.
    This should be run as a cron job daily.
    
    Returns:
        int: Number of documents marked as expired
    """
    today = timezone.now().date()
    
    # Find expired documents
    expired_docs = ResidentDocument.objects.filter(
        status='approved',
        expiry_date__lt=today
    )
    
    count = 0
    for doc in expired_docs:
        # Mark as expired
        old_status = doc.status
        doc.status = 'expired'
        doc.save()
        
        # Create status log
        from .models import DocumentStatusLog
        DocumentStatusLog.objects.create(
            resident_document=doc,
            old_status=old_status,
            new_status='expired',
            changed_by=None,  # System action
            notes=f"Automatically expired by system. Expiry date was {doc.expiry_date}"
        )
        
        # Notify resident
        create_document_notification(
            doc,
            notification_type='expired',
            recipient=doc.resident.user
        )
        
        count += 1
    
    return count


def send_due_date_reminders(days_before=3):
    """
    Send reminders for documents due soon.
    Run as cron job daily.
    
    Args:
        days_before: Send reminder N days before due date
    
    Returns:
        int: Number of reminders sent
    """
    today = timezone.now().date()
    reminder_date = today + timedelta(days=days_before)
    
    # Find documents due soon
    due_soon_docs = ResidentDocument.objects.filter(
        status='pending_upload',
        calculated_due_date=reminder_date
    )
    
    count = 0
    for doc in due_soon_docs:
        # Check if reminder already sent today
        existing_notification = DocumentNotification.objects.filter(
            resident_document=doc,
            notification_type='due_reminder',
            created_at__date=today
        ).exists()
        
        if not existing_notification:
            create_document_notification(
                doc,
                notification_type='due_reminder',
                recipient=doc.resident.user
            )
            count += 1
    
    return count


def send_expiry_reminders(days_before=30):
    """
    Send reminders for documents expiring soon.
    Run as cron job daily.
    
    Args:
        days_before: Send reminder N days before expiry
    
    Returns:
        int: Number of reminders sent
    """
    today = timezone.now().date()
    expiry_threshold = today + timedelta(days=days_before)
    
    # Find documents expiring soon
    expiring_docs = ResidentDocument.objects.filter(
        status='approved',
        expiry_date__lte=expiry_threshold,
        expiry_date__gt=today
    )
    
    count = 0
    for doc in expiring_docs:
        # Check if reminder already sent today
        existing_notification = DocumentNotification.objects.filter(
            resident_document=doc,
            notification_type='expiry_reminder',
            created_at__date=today
        ).exists()
        
        if not existing_notification:
            create_document_notification(
                doc,
                notification_type='expiry_reminder',
                recipient=doc.resident.user
            )
            count += 1
    
    return count


def get_overdue_documents(society=None):
    """
    Get all overdue documents (past calculated due date).
    
    Args:
        society: Optional society filter
    
    Returns:
        QuerySet: Overdue documents
    """
    today = timezone.now().date()
    
    queryset = ResidentDocument.objects.filter(
        status='pending_upload',
        calculated_due_date__lt=today
    )
    
    if society:
        queryset = queryset.filter(society=society)
    
    return queryset


def get_expiring_documents(society=None, days=30):
    """
    Get all documents expiring within specified days.
    
    Args:
        society: Optional society filter
        days: Days threshold
    
    Returns:
        QuerySet: Expiring documents
    """
    today = timezone.now().date()
    expiry_threshold = today + timedelta(days=days)
    
    queryset = ResidentDocument.objects.filter(
        status='approved',
        expiry_date__lte=expiry_threshold,
        expiry_date__gt=today
    )
    
    if society:
        queryset = queryset.filter(society=society)
    
    return queryset


# Django Management Commands (create these in management/commands/)

"""
# management/commands/check_expired_documents.py

from django.apps.management.base import BaseCommand
from myapp.utils import check_and_mark_expired_documents


class Command(BaseCommand):
    help = 'Check and mark expired documents'

    def handle(self, *args, **options):
        count = check_and_mark_expired_documents()
        self.stdout.write(
            self.style.SUCCESS(f'Successfully marked {count} documents as expired')
        )
"""

"""
# management/commands/send_document_reminders.py

from django.apps.management.base import BaseCommand
from myapp.utils import send_due_date_reminders, send_expiry_reminders


class Command(BaseCommand):
    help = 'Send document due date and expiry reminders'

    def add_arguments(self, parser):
        parser.add_argument(
            '--due-days',
            type=int,
            default=3,
            help='Days before due date to send reminder'
        )
        parser.add_argument(
            '--expiry-days',
            type=int,
            default=30,
            help='Days before expiry to send reminder'
        )

    def handle(self, *args, **options):
        due_days = options['due_days']
        expiry_days = options['expiry_days']
        
        due_count = send_due_date_reminders(days_before=due_days)
        expiry_count = send_expiry_reminders(days_before=expiry_days)
        
        self.stdout.write(
            self.style.SUCCESS(
                f'Successfully sent {due_count} due date reminders '
                f'and {expiry_count} expiry reminders'
            )
        )
"""

# Cron job configuration (add to crontab or use django-cron/celery)
"""
# Run every day at 9 AM to check expired documents
0 9 * * * cd /path/to/project && python manage.py check_expired_documents

# Run every day at 9 AM to send reminders (3 days before due, 30 days before expiry)
0 9 * * * cd /path/to/project && python manage.py send_document_reminders --due-days=3 --expiry-days=30
"""