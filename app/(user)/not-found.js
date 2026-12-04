import NotFound from '@/components/NotFound';

export const metadata = {
  title: 'Page not found | Contenaissance',
  robots: { index: false, follow: true },
};

export default function UserNotFound() {
  return <NotFound />;
}
