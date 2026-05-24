import { Injectable, OnModuleInit } from '@nestjs/common';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { AppConfig } from '../../config/configuration';

@Injectable()
export class S3Service implements OnModuleInit {
  private client!: S3Client;

  constructor(private readonly config: AppConfig) {}

  onModuleInit() {
    const s3 = this.config.s3;
    this.client = new S3Client({
      region: s3.region,
      endpoint: s3.endpoint,
      forcePathStyle: s3.forcePathStyle,
      credentials: { accessKeyId: s3.accessKey, secretAccessKey: s3.secretKey },
    });
  }

  presignPut(args: { key: string; contentType: string; expiresIn?: number }) {
    return getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: this.config.s3.bucket,
        Key: args.key,
        ContentType: args.contentType,
      }),
      { expiresIn: args.expiresIn ?? 300 },
    );
  }

  presignGet(args: { key: string; expiresIn?: number }) {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.config.s3.bucket, Key: args.key }),
      { expiresIn: args.expiresIn ?? 300 },
    );
  }

  async delete(key: string) {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.config.s3.bucket, Key: key }));
  }

  publicUrl(key: string): string {
    // For MinIO/dev with anonymous read; in prod swap for CloudFront / signed get.
    const ep = this.config.s3.endpoint.replace(/\/+$/, '');
    return `${ep}/${this.config.s3.bucket}/${key}`;
  }
}
