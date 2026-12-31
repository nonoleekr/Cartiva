import { z } from 'zod';

// The page's security policy blocks generated code, so zod should not try to use it.
// main.tsx imports this first because zod decides when the first schema is created.
z.config({ jitless: true });
