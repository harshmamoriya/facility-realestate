
# signals.py
from django.db.models.signals import post_save, pre_save
from django.dispatch import receiver
from .models import (
    Resident, DocumentTemplate, ResidentDocument,
    DocumentStatusLog
)
from .utils import *

@receiver(post_save, sender=Resident)
def auto_assign_mandatory_documents(sender, instance, created, **kwargs):
    """
    Auto-assign mandatory documents to newly registered residents.
    """
    if created and instance.is_active:
        # Get all mandatory templates for this society
        mandatory_templates = DocumentTemplate.objects.filter(
            society=instance.society,
            is_mandatory=True,
            is_active=True
        )
        
        documents_to_create = []
        for template in mandatory_templates:
            # Check if not already assigned
            if not ResidentDocument.objects.filter(
                resident=instance,
                template=template
            ).exists():
                documents_to_create.append(
                    ResidentDocument(
                        resident=instance,
                        template=template,
                        society=instance.society,
                        assigned_by=None,  # System assignment
                        is_auto_assigned=True,
                        status='pending_upload'
                    )
                )
        
        # Bulk create
        if documents_to_create:
            created_docs = ResidentDocument.objects.bulk_create(documents_to_create)
            
            # Create notifications
            for doc in created_docs:
                create_document_notification(
                    doc,
                    notification_type='assignment',
                    recipient=instance.user
                )


@receiver(pre_save, sender=ResidentDocument)
def track_status_changes(sender, instance, **kwargs):
    """
    Track status changes and create logs automatically.
    """
    if instance.pk:  # Only for existing documents
        try:
            old_instance = ResidentDocument.objects.get(pk=instance.pk)
            
            # Check if status changed
            if old_instance.status != instance.status:
                # Create status log (in post_save to ensure we have updated instance)
                instance._status_changed = True
                instance._old_status = old_instance.status
        except ResidentDocument.DoesNotExist:
            pass


@receiver(post_save, sender=ResidentDocument)
def create_status_log_on_change(sender, instance, created, **kwargs):
    """
    Create status log when status changes.
    """
    if hasattr(instance, '_status_changed') and instance._status_changed:
        # Determine who made the change
        changed_by = None
        if hasattr(instance, '_changed_by_user'):
            changed_by = instance._changed_by_user
        
        DocumentStatusLog.objects.create(
            resident_document=instance,
            old_status=instance._old_status,
            new_status=instance.status,
            changed_by=changed_by,
            notes=f"Status changed from {instance._old_status} to {instance.status}"
        )
        
        # Clean up temporary attributes
        delattr(instance, '_status_changed')
        delattr(instance, '_old_status')
