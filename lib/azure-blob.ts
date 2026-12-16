import { BlobServiceClient } from "@azure/storage-blob";

function getBlobServiceClient(): BlobServiceClient {
  const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING?.trim();

  if (connectionString) {
    // the .env example ships with AccountName=your_account; catch it before Azure
    // fails with a confusing "getaddrinfo ENOTFOUND your_account.blob.core.windows.net"
    if (/AccountName=your_account\b/i.test(connectionString)) {
      throw new Error(
        "Azure Storage is not configured: AZURE_STORAGE_CONNECTION_STRING still has the placeholder 'your_account'. Set the real connection string for the 'contenaissance' storage account.",
      );
    }
    return BlobServiceClient.fromConnectionString(connectionString);
  }

  const accountName = process.env.AZURE_STORAGE_ACCOUNT_NAME?.trim();
  const accountKey = process.env.AZURE_STORAGE_ACCOUNT_KEY?.trim();

  if (accountName && accountKey) {
    return BlobServiceClient.fromConnectionString(
      `DefaultEndpointsProtocol=https;AccountName=${accountName};AccountKey=${accountKey};EndpointSuffix=core.windows.net`,
    );
  }

  throw new Error(
    "Azure Storage is not configured. Set AZURE_STORAGE_CONNECTION_STRING or AZURE_STORAGE_ACCOUNT_NAME + AZURE_STORAGE_ACCOUNT_KEY in .env.local",
  );
}

export function getAzureBlobConfig() {
  const container = process.env.AZURE_STORAGE_CONTAINER?.trim() || "ct-assets";
  const prefix = process.env.AZURE_STORAGE_BLOG_PREFIX?.trim() || "blog";
  const accountName =
    process.env.AZURE_STORAGE_ACCOUNT_NAME?.trim() || "contenaissance";

  return { container, prefix, accountName };
}

export async function uploadToAzureBlob(
  buffer: Buffer,
  blobName: string,
  contentType: string,
): Promise<string> {
  const client = getBlobServiceClient();
  const { container, prefix, accountName } = getAzureBlobConfig();
  const fullBlobName = prefix ? `${prefix}/${blobName}` : blobName;

  const containerClient = client.getContainerClient(container);
  const blockBlobClient = containerClient.getBlockBlobClient(fullBlobName);

  await blockBlobClient.upload(buffer, buffer.length, {
    blobHTTPHeaders: { blobContentType: contentType },
  });

  return `https://${accountName}.blob.core.windows.net/${container}/${fullBlobName}`;
}
