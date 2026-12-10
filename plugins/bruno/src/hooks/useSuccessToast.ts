import {
  alertApiRef,
  toastApiRef,
  useApiHolder,
} from '@backstage/frontend-plugin-api';

export interface SuccessToast {
  title: string;
  description: string;
}

export default function useSuccessToast(): (toast: SuccessToast) => void {
  const apis = useApiHolder();
  return ({ title, description }) => {
    const toastApi = apis.get(toastApiRef);
    if (toastApi) {
      toastApi.post({ title, description, status: 'success', timeout: 5000 });
      return;
    }
    apis
      .get(alertApiRef)
      ?.post({ message: title, severity: 'success', display: 'transient' });
  };
}
