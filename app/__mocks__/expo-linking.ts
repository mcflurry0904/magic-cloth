export const getInitialURL = async (): Promise<string | null> => null;
export const addEventListener = (
  _event: string,
  _listener: (event: { url: string }) => void
): { remove: () => void } => ({
  remove: () => {},
});
