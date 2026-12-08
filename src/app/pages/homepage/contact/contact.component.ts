import { HttpClient } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { FormsModule, NgForm, ReactiveFormsModule, FormControl, FormGroupDirective, Validators, FormGroup } from '@angular/forms';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { ErrorStateMatcher } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';
import { NgClass } from '@angular/common';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { ThemePalette } from '@angular/material/core';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { TranslationService } from '../../../translation.service';
import { TranslateModule } from '@ngx-translate/core';

/** Error when invalid control is dirty, touched, or submitted. */
export class MyErrorStateMatcher implements ErrorStateMatcher {
  isErrorState(control: FormControl | null, form: FormGroupDirective | NgForm | null): boolean {
    const isSubmitted = form && form.submitted;
    return !!(control && control.invalid && (control.dirty || control.touched || isSubmitted));
  }
}

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [FormsModule, MatInputModule, MatFormFieldModule, ReactiveFormsModule, MatIconModule, NgClass, MatCheckboxModule, MatSnackBarModule, TranslateModule],
  templateUrl: './contact.component.html',
  styleUrl: './contact.component.scss'
})

export class ContactComponent {
  constructor(private snackBar: MatSnackBar) { }

  matcher = new MyErrorStateMatcher();

  http = inject(HttpClient);

  contactData = {
    name: '',
    email: '',
    message: '',
    legal: false
  };

  translate = inject(TranslationService);

  isSending = false;

  onSubmit(ngForm: NgForm): void {
    if (ngForm.invalid || this.isSending) {
      return;
    }

    this.isSending = true;

    this.http.post<{ success: boolean }>(
      '/api/contact',
      this.contactData
    ).subscribe({
      next: (response) => {
        this.isSending = false;

        if (response.success === true) {
          ngForm.resetForm({
            name: '',
            email: '',
            message: '',
            legal: false
          });

          this.snackBar.open('Message sent successfully.', 'Close', {
            duration: 5000
          });
        } else {
          this.showError();
        }
      },
      error: () => {
        this.isSending = false;
        this.showError();
      }
    });
  }

  private showError(): void {
    this.snackBar.open(
      'Message could not be sent. Please try again later.',
      'Close',
      { duration: 7000 }
    );
  }
}
