import { Injectable } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_CONFIG, assertApiConfigured } from '../config/api.config';

@Injectable({
  providedIn: 'root'
})

export class HttpService {
  private apiUrl = API_CONFIG.apiUrl;

  constructor(private http: HttpClient) {
    assertApiConfigured();
  }

  get<T>(endpoint: string, params?: any, context?: HttpContext): Observable<T> {
    return this.http.get<T>(`${this.apiUrl}/${endpoint}`, {
      params,
      withCredentials: true,
      ...(context ? { context } : {})
    });
  }

  post<T>(endpoint: string, data: any, context?: HttpContext): Observable<T> {
    return this.http.post<T>(`${this.apiUrl}/${endpoint}`,
      data,
      {
        withCredentials: true,
        ...(context ? { context } : {})
      }
    );
  }

  put<T>(endpoint: string, data: any, context?: HttpContext): Observable<T> {
    return this.http.put<T>(`${this.apiUrl}/${endpoint}`, data, {
      withCredentials: true,
      ...(context ? { context } : {})
    });
  }

  delete<T>(endpoint: string, context?: HttpContext): Observable<T> {
    return this.http.delete<T>(`${this.apiUrl}/${endpoint}`, {
      withCredentials: true,
      ...(context ? { context } : {})
    });
  }
}
