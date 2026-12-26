import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';

@Component({
  imports: [ButtonDirective, RouterLink],
  selector: 'app-not-found',
  templateUrl: './not-found.html',
})
export class NotFound {}
