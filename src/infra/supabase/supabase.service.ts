import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable()
export class SupabaseService {
  private readonly client: SupabaseClient;

  constructor(private readonly configService: ConfigService) {
    const supabaseUrl = this.configService.get<string>('SUPABASE_URL');
    const serviceRoleKey = this.configService.get<string>(
      'SUPABASE_SERVICE_ROLE_KEY',
    );
    const anonKey = this.configService.get<string>('SUPABASE_ANON_KEY');
    const supabaseKey = serviceRoleKey ?? anonKey;

    if (!supabaseUrl) {
      throw new Error('Variavel SUPABASE_URL nao configurada no .env.');
    }

    if (!supabaseKey) {
      throw new Error(
        'Configure SUPABASE_SERVICE_ROLE_KEY ou SUPABASE_ANON_KEY no .env.',
      );
    }

    this.client = createClient(supabaseUrl, supabaseKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }

  getClient(): SupabaseClient {
    return this.client;
  }

  from(table: string) {
    return this.client.from(table);
  }
}
