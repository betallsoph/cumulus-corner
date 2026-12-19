declare global {
  namespace App {}

  interface Window {
    __downloadMock?: {
      pay: (paymentId?: string) => void;
    };
  }
}

export {};