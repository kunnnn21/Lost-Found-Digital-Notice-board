import { Client, Databases, Storage } from 'node-appwrite';

export function createAppwriteClients(appwriteConfig) {
  const client = new Client()
    .setEndpoint(appwriteConfig.endpoint)
    .setProject(appwriteConfig.projectId)
    .setKey(appwriteConfig.apiKey);

  // node-appwrite v14 injects an older undici dispatcher from node-fetch-native-with-agent
  // that throws `InvalidArgumentError: invalid onError method` on Node 26's native fetch.
  const originalPrepareRequest = client.prepareRequest.bind(client);
  client.prepareRequest = (method, url, headers = {}, params = {}) => {
    const prepared = originalPrepareRequest(method, url, headers, params);
    if (!client.config.selfSigned && prepared?.options?.dispatcher) {
      delete prepared.options.dispatcher;
    }
    return prepared;
  };

  return {
    client,
    databases: new Databases(client),
    storage: new Storage(client),
  };
}
