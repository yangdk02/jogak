import { Component, ErrorInfo, ReactNode } from 'react';
import { FIREBASE_CONFIG_META, isQuotaError } from '../firebase';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const quota = isQuotaError(this.state.error);
    const upgradeUrl = `https://console.firebase.google.com/project/${FIREBASE_CONFIG_META.projectId}/firestore/databases/${FIREBASE_CONFIG_META.databaseId}/data?openUpgradeDialog=true`;

    return (
      <div className="min-h-screen w-full desktop-sky flex items-center justify-center p-4">
        <div className="px-window w-full max-w-md">
          <header className="px-titlebar px-3 py-2">
            <h1 className="font-pixel-display text-lg text-[#163656]">문제가 발생했습니다</h1>
          </header>
          <div className="p-4 bg-[#F4FAFF] space-y-3 text-xs text-[#1D3E60]">
            {quota ? (
              <p className="leading-relaxed">
                일일 데이터베이스 사용량 한도에 도달했습니다. 다음 날 자정(태평양 표준시)에 초기화됩니다.{' '}
                <a
                  href={upgradeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#1D4ED8] underline font-bold"
                >
                  사용량 확인
                </a>
              </p>
            ) : (
              <p className="leading-relaxed">
                게임 상태를 불러오거나 저장하는 중 예기치 않은 오류가 발생했습니다. 페이지를 새로고침하면
                마지막으로 저장된 계정 상태에서 이어서 진행할 수 있습니다.
              </p>
            )}
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-btn-primary h-9 px-4 font-bold"
              >
                새로고침
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
