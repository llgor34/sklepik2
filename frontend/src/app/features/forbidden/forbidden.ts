import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';

@Component({
  imports: [ButtonDirective, RouterLink],
  selector: 'app-forbidden',
  templateUrl: './forbidden.html',
})
export class Forbidden {}
