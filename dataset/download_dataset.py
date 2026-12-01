import os
import urllib.request
import zipfile
import sys

DATASET_DIR = os.path.dirname(os.path.abspath(__file__))

FILES = {
    "segment_level_data.zip": "https://zenodo.org/api/records/15769359/files/segment_level_data.zip/content",
    "gtfs_data.zip": "https://zenodo.org/api/records/15769359/files/gtfs_data.zip/content"
}

def download_and_extract():
    print(f"Dataset target directory: {DATASET_DIR}")
    for filename, url in FILES.items():
        zip_path = os.path.join(DATASET_DIR, filename)
        extract_folder = os.path.join(DATASET_DIR, filename.replace(".zip", ""))
        
        if os.path.exists(extract_folder) and len(os.listdir(extract_folder)) > 0:
            print(f"[ALREADY EXTRACTED] {extract_folder}")
            continue

        if not os.path.exists(zip_path):
            print(f"[DOWNLOADING] {filename} from {url}...")
            opener = urllib.request.build_opener()
            opener.addheaders = [('User-agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)')]
            urllib.request.install_opener(opener)
            
            def report_hook(block_num, block_size, total_size):
                downloaded = block_num * block_size
                if total_size > 0:
                    percent = downloaded * 100 / total_size
                    if block_num % 100 == 0:
                        sys.stdout.write(f"\r  Downloaded {downloaded / 1024 / 1024:.2f} MB / {total_size / 1024 / 1024:.2f} MB ({percent:.1f}%)")
                        sys.stdout.flush()

            urllib.request.urlretrieve(url, zip_path, reporthook=report_hook)
            print(f"\n[DOWNLOAD COMPLETE] {filename} ({os.path.getsize(zip_path) / 1024 / 1024:.2f} MB)")

        print(f"[EXTRACTING] {filename} -> {extract_folder}...")
        os.makedirs(extract_folder, exist_ok=True)
        with zipfile.ZipFile(zip_path, 'r') as zip_ref:
            zip_ref.extractall(extract_folder)
        print(f"[EXTRACTED SUCCESS] {extract_folder}")

if __name__ == "__main__":
    download_and_extract()
