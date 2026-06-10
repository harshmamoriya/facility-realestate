# management/commands/send_document_reminders.py
"""
Django management command for sending document reminders.
Run as: python manage.py send_document_reminders
"""
from django.core.management.base import BaseCommand
from ...utils import send_due_date_reminders, send_expiry_reminders


class Command(BaseCommand):
    help = 'Send due date and expiry reminders for documents'
    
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
                f'Sent {due_count} due date reminders and '
                f'{expiry_count} expiry reminders.'
            )
        )

