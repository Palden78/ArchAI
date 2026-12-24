import os

import boto3

ENDPOINT = os.environ['S3_ENDPOINT_URL']
BUCKET = os.environ['S3_BUCKET_NAME']
ACCESS_KEY = os.environ['S3_ACCESS_KEY']
SECRET_KEY = os.environ['S3_SECRET_KEY']

def getS3Client():
    return boto3.client('s3',
                        endpoint_url=ENDPOINT,
                        aws_access_key_id=ACCESS_KEY,
                        aws_secret_access_key=SECRET_KEY)