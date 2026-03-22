/**
 * 英语学习平台 - 文档上传页面 JavaScript
 * 功能：文件拖拽上传、进度显示、上传成功后跳转学习页、已上传文档列表
 */

$(function () {
    var selectedFile = null;

    // ─────────────────────────────────────────
    //  文件选择逻辑
    // ─────────────────────────────────────────
    $('#uploadZone').on('click', function () {
        document.getElementById('fileInput').click();
    });

    $('#fileInput').on('change', function () {
        var file = this.files[0];
        if (file) {
            selectFile(file);
        }
    });

    // 拖拽支持
    $('#uploadZone').on('dragover', function (e) {
        e.preventDefault();
        e.stopPropagation();
        $(this).addClass('drag-over');
    });

    $('#uploadZone').on('dragleave', function (e) {
        e.preventDefault();
        e.stopPropagation();
        $(this).removeClass('drag-over');
    });

    $('#uploadZone').on('drop', function (e) {
        e.preventDefault();
        e.stopPropagation();
        $(this).removeClass('drag-over');
        var file = e.originalEvent.dataTransfer.files[0];
        if (file) {
            selectFile(file);
        }
    });

    function selectFile(file) {
        var allowedExt = ['.txt', '.doc', '.docx', '.pdf'];
        var ext = '.' + file.name.split('.').pop().toLowerCase();
        if (allowedExt.indexOf(ext) === -1) {
            showError('不支持的文件格式，请上传 TXT、Word 或 PDF 文件');
            return;
        }
        if (file.size > 50 * 1024 * 1024) {
            showError('文件大小超过 50MB 限制');
            return;
        }

        selectedFile = file;
        hideError();

        // 显示已选中文件信息
        $('#uploadZone').addClass('file-selected').removeClass('drag-over');
        $('#uploadZone .upload-zone-content').addClass('d-none');
        $('#selectedFileInfo').removeClass('d-none');
        $('#selectedFileName').text(file.name);
        $('#selectedFileSize').text('大小：' + formatFileSize(file.size));
        $('#uploadBtn').prop('disabled', false);
    }

    // ─────────────────────────────────────────
    //  上传逻辑
    // ─────────────────────────────────────────
    $('#uploadBtn').on('click', function () {
        if (!selectedFile) return;
        uploadFile(selectedFile);
    });

    function uploadFile(file) {
        $('#uploadBtn').prop('disabled', true).html(
            '<span class="spinner-border spinner-border-sm mr-2" role="status"></span>解析中...'
        );
        $('#progressArea').removeClass('d-none');
        hideError();

        // 模拟进度（上传过程中）
        var progress = 0;
        var progressInterval = setInterval(function () {
            progress = Math.min(progress + Math.random() * 15, 85);
            updateProgress(progress, '正在上传并解析文档...');
        }, 300);

        var formData = new FormData();
        formData.append('file', file);

        $.ajax({
            url: '/api/document/upload',
            type: 'POST',
            data: formData,
            processData: false,
            contentType: false,
            timeout: 120000,
            success: function (response) {
                clearInterval(progressInterval);
                if (response.success) {
                    updateProgress(100, '解析完成！正在跳转...');
                    var docId = response.data.docId;
                    var total = response.data.totalSentences;

                    // 保存到 sessionStorage
                    sessionStorage.setItem('lastDocId', docId);
                    sessionStorage.setItem('lastDocName', file.name);

                    // 更新文档列表
                    loadDocumentList();

                    setTimeout(function () {
                        window.location.href = '/learn?docId=' + docId;
                    }, 800);
                } else {
                    clearInterval(progressInterval);
                    showError(response.message || '上传失败，请重试');
                    resetUploadBtn();
                }
            },
            error: function (xhr) {
                clearInterval(progressInterval);
                var msg = '上传失败，请检查网络连接';
                try {
                    var resp = JSON.parse(xhr.responseText);
                    if (resp.message) msg = resp.message;
                } catch (e) {}
                showError(msg);
                resetUploadBtn();
                $('#progressArea').addClass('d-none');
            }
        });
    }

    function updateProgress(percent, text) {
        $('#progressBar').css('width', percent + '%');
        $('#progressText').text(text);
    }

    function resetUploadBtn() {
        $('#uploadBtn').prop('disabled', false).html(
            '<i class="fas fa-rocket mr-2"></i>开始解析'
        );
    }

    // ─────────────────────────────────────────
    //  已上传文档列表
    // ─────────────────────────────────────────
    function loadDocumentList() {
        $.get('/api/document/list', function (response) {
            if (response.success && response.data && response.data.length > 0) {
                var html = '';
                response.data.forEach(function (doc) {
                    var time = new Date(doc.uploadTime).toLocaleTimeString('zh-CN');
                    html += '<div class="doc-list-item">' +
                        '<div>' +
                            '<div class="doc-name"><i class="fas fa-file-alt mr-2 text-primary"></i>' + escapeHtml(doc.fileName) + '</div>' +
                            '<div class="doc-meta">共 ' + doc.totalSentences + ' 句 &nbsp;·&nbsp; ' + time + '</div>' +
                        '</div>' +
                        '<a href="/learn?docId=' + doc.docId + '" class="btn btn-sm btn-outline-primary">' +
                            '<i class="fas fa-play mr-1"></i>学习' +
                        '</a>' +
                    '</div>';
                });
                $('#docListBody').html(html);
                $('#docListCard').removeClass('d-none');
            }
        });
    }

    // 初始化时加载文档列表
    loadDocumentList();

    // ─────────────────────────────────────────
    //  工具函数
    // ─────────────────────────────────────────
    function showError(msg) {
        $('#errorMsg').text(msg);
        $('#errorAlert').removeClass('d-none');
    }

    function hideError() {
        $('#errorAlert').addClass('d-none');
    }

    function formatFileSize(bytes) {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    }

    function escapeHtml(str) {
        return $('<div>').text(str).html();
    }
});
