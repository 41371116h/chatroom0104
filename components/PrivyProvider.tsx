'use client';

import { PrivyProvider as Privy } from '@privy-io/react-auth';
import { ReactNode } from 'react';

export default function PrivyProvider({ children }: { children: ReactNode }) {
  const appId = process.env.NEXT_PUBLIC_PRIVY_APP_ID;

  // 如果沒有設定 Privy App ID，顯示錯誤訊息
  if (!appId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-red-50">
        <div className="max-w-md p-8 bg-white rounded-lg shadow-lg">
          <h2 className="text-2xl font-bold text-red-600 mb-4">設定錯誤</h2>
          <p className="text-gray-700 mb-4">
            請在 <code className="bg-gray-100 px-2 py-1 rounded">.env.local</code> 檔案中設定 Privy App ID
          </p>
          <pre className="bg-gray-100 p-4 rounded text-sm overflow-x-auto">
            NEXT_PUBLIC_PRIVY_APP_ID=你的_privy_app_id
          </pre>
          <p className="text-sm text-gray-500 mt-4">
            設定完成後請重新啟動開發伺服器
          </p>
        </div>
      </div>
    );
  }

  return (
    <Privy
      appId={appId}
      config={{
        appearance: {
          theme: 'dark',
          accentColor: '#676FFF',
        },
        loginMethods: ['email', 'google'],
      }}
    >
      {children}
    </Privy>
  );
}
