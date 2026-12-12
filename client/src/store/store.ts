import { configureStore } from '@reduxjs/toolkit';
import { graphLensApi } from './api.ts';
import uiReducer from './uiSlice.ts';

export const store = configureStore({
  reducer: {
    [graphLensApi.reducerPath]: graphLensApi.reducer,
    ui: uiReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(graphLensApi.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
