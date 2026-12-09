import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-redirect-home',
  template: '',
})
export class RedirectHomeComponent implements OnInit {
  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
  ) {}

  ngOnInit(): void {
    void this.router.navigateByUrl(this.auth.homePath(), { replaceUrl: true });
  }
}
