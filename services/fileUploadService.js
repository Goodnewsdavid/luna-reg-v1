const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(uploadsDir, file.fieldname);
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}-${Date.now()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

// File filter for security
const fileFilter = (req, file, cb) => {
  const allowedTypes = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/gif': '.gif',
    'application/pdf': '.pdf',
    'application/msword': '.doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
    'application/vnd.ms-excel': '.xls',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
    'text/plain': '.txt',
    'text/csv': '.csv'
  };

  if (allowedTypes[file.mimetype]) {
    cb(null, true);
  } else {
    cb(new Error(`File type ${file.mimetype} is not allowed`), false);
  }
};

// Multer configuration
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
    files: 5 // Maximum 5 files per request
  }
});

// File upload service
const fileUploadService = {
  // Get multer middleware for different upload types
  getUploadMiddleware: (fieldName, maxCount = 1) => {
    return upload.array(fieldName, maxCount);
  },

  // Get single file upload middleware
  getSingleUploadMiddleware: (fieldName) => {
    return upload.single(fieldName);
  },

  // Get multiple file upload middleware
  getMultipleUploadMiddleware: (fieldName, maxCount = 5) => {
    return upload.array(fieldName, maxCount);
  },

  // Process uploaded files
  processUploadedFiles: (files) => {
    if (!files || files.length === 0) {
      return [];
    }

    return files.map(file => ({
      id: uuidv4(),
      originalName: file.originalname,
      filename: file.filename,
      path: file.path,
      size: file.size,
      mimetype: file.mimetype,
      uploadedAt: new Date().toISOString(),
      url: `/uploads/${file.fieldname}/${file.filename}`
    }));
  },

  // Delete file
  deleteFile: (filePath) => {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        return { success: true };
      }
      return { success: false, error: 'File not found' };
    } catch (error) {
      console.error('File deletion error:', error);
      return { success: false, error: error.message };
    }
  },

  // Get file info
  getFileInfo: (filePath) => {
    try {
      if (fs.existsSync(filePath)) {
        const stats = fs.statSync(filePath);
        return {
          success: true,
          info: {
            size: stats.size,
            created: stats.birthtime,
            modified: stats.mtime,
            isFile: stats.isFile(),
            isDirectory: stats.isDirectory()
          }
        };
      }
      return { success: false, error: 'File not found' };
    } catch (error) {
      console.error('Get file info error:', error);
      return { success: false, error: error.message };
    }
  },

  // Validate file type
  validateFileType: (file, allowedTypes) => {
    return allowedTypes.includes(file.mimetype);
  },

  // Validate file size
  validateFileSize: (file, maxSizeInMB) => {
    const maxSizeInBytes = maxSizeInMB * 1024 * 1024;
    return file.size <= maxSizeInBytes;
  },

  // Get file extension
  getFileExtension: (filename) => {
    return path.extname(filename).toLowerCase();
  },

  // Generate secure filename
  generateSecureFilename: (originalName) => {
    const ext = path.extname(originalName);
    const name = path.basename(originalName, ext);
    const sanitizedName = name.replace(/[^a-zA-Z0-9]/g, '_');
    return `${sanitizedName}_${uuidv4()}${ext}`;
  },

  // Clean up old files (for maintenance)
  cleanupOldFiles: (daysOld = 30) => {
    try {
      const cutoffDate = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);
      let deletedCount = 0;

      const cleanupDirectory = (dir) => {
        const files = fs.readdirSync(dir);
        
        files.forEach(file => {
          const filePath = path.join(dir, file);
          const stats = fs.statSync(filePath);
          
          if (stats.isDirectory()) {
            cleanupDirectory(filePath);
            // Remove empty directories
            try {
              fs.rmdirSync(filePath);
            } catch (error) {
              // Directory not empty, ignore
            }
          } else if (stats.mtime < cutoffDate) {
            fs.unlinkSync(filePath);
            deletedCount++;
          }
        });
      };

      cleanupDirectory(uploadsDir);
      
      return {
        success: true,
        deletedCount,
        message: `Cleaned up ${deletedCount} files older than ${daysOld} days`
      };
    } catch (error) {
      console.error('File cleanup error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
};

module.exports = fileUploadService;
