# management/commands/check_expired_documents.py
"""
Django management command for checking expired documents.
Run as: python manage.py check_expired_documents
"""
from django.core.management.base import BaseCommand
from ...utils import check_and_mark_expired_documents


class Command(BaseCommand):
    help = 'Check and mark expired documents'
    
    def handle(self, *args, **options):
        count = check_and_mark_expired_documents()
        self.stdout.write(
            self.style.SUCCESS(
                f'Successfully marked {count} documents as expired.'
            )
        )

